-- One-time welcome steps for new accounts (migration account_welcome): language, profile photo and
-- a few active people to follow. Shown once, only to accounts made in the last 3 days.
create table if not exists public.account_welcome (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  done_at timestamptz not null default now()
);
alter table public.account_welcome enable row level security;
revoke all on table public.account_welcome from public, anon, authenticated;
grant all on table public.account_welcome to service_role;

-- Whether to show the welcome steps, and up to _limit active people to suggest: hosts LIVE now
-- first, then people with LIVEs (and their viewers) in the last 7 days or public videos in the
-- last 14 days. Never yourself, people you follow, private, closed, LIVE-banned or blocked accounts.
create or replace function public.welcome_info(_actor uuid, _limit integer default 6)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  me_created timestamptz;
  me_avatar text;
  me_closed timestamptz;
  lim int := least(greatest(coalesce(_limit, 6), 1), 12);
  people jsonb;
begin
  select p.created_at, p.avatar_url, p.closed_at into me_created, me_avatar, me_closed
  from profiles p where p.id = _actor;
  if me_created is null or me_closed is not null or me_created < now() - interval '3 days'
     or exists(select 1 from account_welcome w where w.user_id = _actor) then
    return jsonb_build_object('show', false, 'has_photo', coalesce(me_avatar, '') <> '', 'people', '[]'::jsonb);
  end if;
  with cand as (
    select r.host_id as id from live_rooms r where not r.test_only and r.created_at > now() - interval '7 days'
    union
    select v.author_id from videos v
    where v.deleted_at is null and v.visibility = 'public' and v.created_at > now() - interval '14 days'
  ),
  scored as (
    select p.id, p.display_name, p.username, p.avatar_url, a.followers, a.live_room_id,
      (case when a.live_room_id is not null then 1000 else 0 end)
        + least(a.viewers, 200) * 3 + least(a.lives, 20) * 10 + least(a.videos, 20) * 8
        + ln(1 + a.followers) * 20
        + (case when coalesce(p.verified, false) then 40 else 0 end)
        + (case when coalesce(p.avatar_url, '') <> '' then 60 else 0 end) as score
    from cand c
    join profiles p on p.id = c.id
    cross join lateral (
      select
        (select count(*) from follows f where f.followed_id = p.id) as followers,
        (select r.id from live_rooms r where r.host_id = p.id and r.status = 'live' and r.media_state = 'live'
           and not r.test_only order by r.created_at desc limit 1) as live_room_id,
        (select count(*) from live_rooms r where r.host_id = p.id and not r.test_only
           and r.created_at > now() - interval '7 days') as lives,
        (select count(distinct s.user_id) from live_viewer_sessions s join live_rooms r on r.id = s.room_id
           where r.host_id = p.id and not r.test_only and r.created_at > now() - interval '7 days'
             and s.user_id <> p.id) as viewers,
        (select count(*) from videos v where v.author_id = p.id and v.deleted_at is null
           and v.visibility = 'public' and v.created_at > now() - interval '14 days') as videos
    ) a
    where p.id <> _actor and p.closed_at is null and not coalesce(p.private_account, false)
      and not exists(select 1 from follows f where f.follower_id = _actor and f.followed_id = p.id)
      and not is_live_banned(p.id) and not accounts_blocked(_actor, p.id)
    order by score desc
    limit lim
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', s.id, 'display_name', s.display_name, 'username', s.username, 'avatar_url', s.avatar_url,
      'followers', s.followers, 'live_room_id', s.live_room_id) order by s.score desc), '[]'::jsonb)
  into people from scored s;
  return jsonb_build_object('show', true, 'has_photo', coalesce(me_avatar, '') <> '', 'people', people);
end $$;

-- The welcome steps were finished or skipped: never show them again.
create or replace function public.welcome_done(_actor uuid)
returns boolean language sql security definer set search_path = public as $$
  insert into account_welcome(user_id) select _actor where exists(select 1 from profiles where id = _actor)
  on conflict (user_id) do nothing;
  select true;
$$;

revoke all on function public.welcome_info(uuid, integer) from public, anon, authenticated;
revoke all on function public.welcome_done(uuid) from public, anon, authenticated;
grant execute on function public.welcome_info(uuid, integer) to service_role;
grant execute on function public.welcome_done(uuid) to service_role;
