-- Who is blocked or muted in a LIVE (migration room_blocked_list). Reference copy.
-- Owner, 18 Dec 2026: a viewer blocked from the LIVE showed in no list, and the only
-- way back was typing their user ID.

-- People blocked from this LIVE or with a running comment mute, for its host, its LIVE
-- admins and app admins (can_moderate_room). Service-only.
create or replace function public.room_blocked_people(_actor uuid, _room uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.can_moderate_room(_actor, _room) then
    raise exception 'Moderator required' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', c.user_id, 'name', coalesce(nullif(p.display_name, ''), p.username),
      'username', p.username, 'avatar', p.avatar_url, 'blocked', c.blocked,
      'muted_until', case when c.muted_until > now() then c.muted_until end)
      order by c.blocked desc, lower(coalesce(nullif(p.display_name, ''), p.username)))
    from public.room_user_controls c
    left join public.profiles p on p.id = c.user_id
    where c.room_id = _room and (c.blocked or c.muted_until > now())
  ), '[]'::jsonb);
end $$;

-- People the actor blocked from their own LIVE that is on air now (Settings). Service-only.
-- Replaced by host-live-blocks.sql (blocks now follow the host to every LIVE).
create or replace function public.my_live_blocks(_actor uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'room', c.room_id, 'id', c.user_id,
      'name', coalesce(nullif(p.display_name, ''), p.username),
      'username', p.username, 'avatar', p.avatar_url)
      order by lower(coalesce(nullif(p.display_name, ''), p.username))), '[]'::jsonb)
  from public.live_rooms r
  join public.room_user_controls c on c.room_id = r.id and c.blocked
  left join public.profiles p on p.id = c.user_id
  where r.host_id = _actor and r.status <> 'ended';
$$;

revoke all on function public.room_blocked_people(uuid, uuid) from public, anon, authenticated;
revoke all on function public.my_live_blocks(uuid) from public, anon, authenticated;
grant execute on function public.room_blocked_people(uuid, uuid) to service_role;
grant execute on function public.my_live_blocks(uuid) to service_role;
