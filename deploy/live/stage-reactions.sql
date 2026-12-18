-- Emoji reactions on the LIVE stage (migration stage_reactions).
--
-- The host and the active mic guests send one emoji from a fixed set; everyone in the LIVE, and
-- in every other room of the same open PK, sees it small by that person's name for about three
-- seconds. Nothing is kept but a per-person rate limit: the reaction travels only in the
-- broadcast (`stage_react` on the room channels), never in live_events.
--
-- Keep the emoji list equal to STAGE_REACTIONS in src/lib/stage-reactions.ts.

create table if not exists public.live_stage_reacts (
  room_id uuid not null,
  user_id uuid not null,
  last_at timestamptz not null default clock_timestamp(),
  window_at timestamptz not null default clock_timestamp(),
  window_n integer not null default 1,
  primary key (room_id, user_id)
);
alter table public.live_stage_reacts enable row level security;
revoke all on table public.live_stage_reacts from public, anon, authenticated;
grant all on table public.live_stage_reacts to service_role;

create or replace function public.room_stage_react(
  _actor uuid,
  _room uuid,
  _emoji text,
  _nonce text default ''
) returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  rm public.live_rooms%rowtype;
  allowed boolean;
  body jsonb;
  other_room uuid;
begin
  if _emoji is null or not (_emoji = any (array[
    'smile', 'laugh', 'love', 'kiss', 'cool',
    'sad', 'cry', 'angry', 'wow', 'broken',
    'heart', 'sun', 'kurdistan', 'fire', 'crown'
  ])) then
    raise exception 'Unknown reaction' using errcode = '22023';
  end if;
  if not public.can_access_live_room(_actor, _room) then
    raise exception 'Room access denied' using errcode = '42501';
  end if;
  select * into rm from public.live_rooms where id = _room and status = 'live';
  if not found then
    raise exception 'Room not live' using errcode = '22023';
  end if;
  -- Only people holding the mic: the host or an active seat.
  if rm.host_id <> _actor and not exists (
    select 1 from public.live_seats s
    where s.room_id = _room and s.user_id = _actor and s.status = 'active'
  ) then
    raise exception 'Seat required' using errcode = '42501';
  end if;
  -- At most one reaction every 0.6 seconds and 20 in 30 seconds per person in a room.
  insert into public.live_stage_reacts as l (room_id, user_id, last_at, window_at, window_n)
  values (_room, _actor, clock_timestamp(), clock_timestamp(), 1)
  on conflict (room_id, user_id) do update set
    last_at = excluded.last_at,
    window_at = case when l.window_at < excluded.last_at - interval '30 seconds'
      then excluded.last_at else l.window_at end,
    window_n = case when l.window_at < excluded.last_at - interval '30 seconds'
      then 1 else l.window_n + 1 end
  where l.last_at < excluded.last_at - interval '600 milliseconds'
    and (l.window_at < excluded.last_at - interval '30 seconds' or l.window_n < 20)
  returning true into allowed;
  if allowed is null then
    return jsonb_build_object('ok', false, 'reason', 'slow_down');
  end if;
  body := jsonb_build_object(
    'userId', _actor,
    'roomId', _room,
    'emoji', _emoji,
    'nonce', left(coalesce(_nonce, ''), 24),
    'serverTime', clock_timestamp()
  );
  perform realtime.send(body, 'stage_react', 'room:' || _room::text, true);
  -- In a PK every other room shows this side too, so it hears about the reaction as well.
  for other_room in
    select distinct o.room_id
    from public.pk_participants me
    join public.pk_battles b on b.id = me.battle_id
      and b.phase not in ('invited', 'declined', 'expired', 'ended', 'stopped')
    join public.pk_participants o on o.battle_id = b.id and o.room_id <> me.room_id
    where me.room_id = _room
  loop
    perform realtime.send(body, 'stage_react', 'room:' || other_room::text, true);
  end loop;
  -- Rows of people who stopped reacting are tidied now and then.
  if random() < 0.01 then
    delete from public.live_stage_reacts where last_at < clock_timestamp() - interval '1 day';
  end if;
  return body || jsonb_build_object('ok', true);
end;
$function$;

revoke all on function public.room_stage_react(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.room_stage_react(uuid, uuid, text, text) to service_role;
