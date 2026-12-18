-- Reference copy of migration host_live_blocks.
-- LIVE blocks follow the host to every LIVE (owner, 18 Dec 2026, TikTok style).
create table if not exists public.host_live_blocks (
  host_id uuid not null references public.profiles(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (host_id, user_id)
);
alter table public.host_live_blocks enable row level security;
revoke all on public.host_live_blocks from public, anon, authenticated;
grant select, insert, update, delete on public.host_live_blocks to service_role;

-- A block or unblock in any LIVE is kept for that LIVE's host.
create or replace function public.sync_host_live_block()
returns trigger language plpgsql security definer set search_path = public as $$
declare _host uuid;
begin
  select host_id into _host from public.live_rooms where id = new.room_id;
  if _host is null or _host = new.user_id then return new; end if;
  if new.blocked then
    insert into public.host_live_blocks(host_id, user_id, actor_id)
      values (_host, new.user_id, new.actor_id) on conflict do nothing;
  elsif tg_op = 'UPDATE' and old.blocked then
    delete from public.host_live_blocks where host_id = _host and user_id = new.user_id;
  end if;
  return new;
end $$;
drop trigger if exists room_user_controls_host_block on public.room_user_controls;
create trigger room_user_controls_host_block
  after insert or update of blocked on public.room_user_controls
  for each row execute function public.sync_host_live_block();

-- A new LIVE starts with the host's blocks.
create or replace function public.apply_host_live_blocks()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.room_user_controls(room_id, user_id, actor_id, blocked)
  select new.id, b.user_id, coalesce(b.actor_id, new.host_id), true
  from public.host_live_blocks b
  where b.host_id = new.host_id
  on conflict (room_id, user_id) do update set blocked = true;
  return new;
end $$;
drop trigger if exists live_rooms_host_blocks on public.live_rooms;
create trigger live_rooms_host_blocks
  after insert on public.live_rooms
  for each row execute function public.apply_host_live_blocks();

-- Blocks already made in LIVEs count for their hosts from now on.
insert into public.host_live_blocks(host_id, user_id, actor_id)
select distinct on (r.host_id, c.user_id) r.host_id, c.user_id, c.actor_id
from public.room_user_controls c join public.live_rooms r on r.id = c.room_id
where c.blocked and c.user_id <> r.host_id
order by r.host_id, c.user_id, r.created_at desc
on conflict do nothing;

-- Settings: everyone blocked from your LIVEs (on air or not). Service-only.
drop function if exists public.my_live_blocks(uuid);
create or replace function public.my_live_blocks(_actor uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', b.user_id, 'name', coalesce(nullif(p.display_name, ''), p.username),
      'username', p.username, 'avatar', p.avatar_url,
      -- the host's newest LIVE (additive; older clients unblocked through it)
      'room', (select r.id from public.live_rooms r where r.host_id = _actor order by r.created_at desc limit 1))
      order by b.created_at desc), '[]'::jsonb)
  from public.host_live_blocks b
  left join public.profiles p on p.id = b.user_id
  where b.host_id = _actor;
$$;

-- Settings: let someone back into all your LIVEs. Service-only.
create or replace function public.host_live_unblock(_actor uuid, _target uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.room_user_controls c set blocked = false, actor_id = _actor
    from public.live_rooms r
   where r.id = c.room_id and r.host_id = _actor and c.user_id = _target and c.blocked;
  delete from public.host_live_blocks where host_id = _actor and user_id = _target;
  return true;
end $$;

revoke all on function public.my_live_blocks(uuid) from public, anon, authenticated;
revoke all on function public.host_live_unblock(uuid, uuid) from public, anon, authenticated;
revoke all on function public.sync_host_live_block() from public, anon, authenticated;
revoke all on function public.apply_host_live_blocks() from public, anon, authenticated;
grant execute on function public.my_live_blocks(uuid) to service_role;
grant execute on function public.host_live_unblock(uuid, uuid) to service_role;
