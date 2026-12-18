-- LIVE places (reference copy of the migrations `city_lives` and `live_places_gps`).
-- Owner, 18 Dec 2026: the place must work for the whole world and come from GPS, not a list.
-- When someone goes LIVE their phone asks once for its location; the server turns it into the
-- country (ISO code) and, inside the Kurdistan region, the nearest Kurdish city
-- (src/lib/live-place.server.ts) and keeps only those names for that LIVE. Coordinates are
-- never stored or logged. Nothing is kept for someone who does not allow it.
-- The first version (`city_lives`: a city chosen by hand in Settings, profile_cities) is
-- removed here.
drop trigger if exists profiles_forget_city on public.profiles;
drop function if exists public.profile_cities_forget_closed();
drop function if exists public.get_my_city(uuid);
drop function if exists public.set_my_city(uuid, text);
drop table if exists public.profile_cities;

create table if not exists public.live_room_places (
  room_id uuid primary key references public.live_rooms(id) on delete cascade,
  country text not null check (country ~ '^[A-Z]{2}$'),
  city text check (city in ('erbil','sulaymaniyah','duhok','kirkuk','halabja','zakho','soran',
    'ranya','kalar','koya','akre','chamchamal','khanaqin','shingal')),
  set_at timestamptz not null default now()
);
alter table public.live_room_places enable row level security;
revoke all on public.live_room_places from public, anon, authenticated;
grant all on public.live_room_places to service_role;

-- The host of a LIVE that has not ended sets its place (again on a later call).
create or replace function public.set_live_place(_actor uuid, _room uuid, _country text, _city text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from live_rooms where id = _room and host_id = _actor and status <> 'ended') then
    raise exception 'LIVE unavailable' using errcode = '42501';
  end if;
  if _country is null or _country !~ '^[A-Z]{2}$' then
    raise exception 'Invalid place' using errcode = '22023';
  end if;
  insert into live_room_places (room_id, country, city) values (_room, _country, nullif(_city, ''))
  on conflict (room_id) do update set country = excluded.country, city = excluded.city, set_at = now();
  return jsonb_build_object('country', _country, 'city', nullif(_city, ''));
end $$;
revoke all on function public.set_live_place(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.set_live_place(uuid, uuid, text, text) to service_role;

-- live_rank as in deploy/search/live-rank.sql, plus the LIVE's place (additive `country`, `place`).
create or replace function public.live_rank(_actor uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare out jsonb;
begin
  if _actor is null then raise exception 'Invalid query' using errcode = '22023'; end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.score desc, x.started desc), '[]') into out from (
    select r.id, r.host_id,
      exists(select 1 from follows f where f.follower_id = _actor and f.followed_id = r.host_id) as following,
      exists(select 1 from follows f where f.follower_id = _actor and f.followed_id = r.host_id)
        and exists(select 1 from follows f where f.follower_id = r.host_id and f.followed_id = _actor) as friend,
      a.viewers, r.like_count as likes, a.coins,
      round((a.viewers * 20 + a.likers * 15 + sqrt(greatest(r.like_count, 0)) * 3
        + ln(1 + a.coins_recent) * 25 + ln(1 + a.coins) * 10 + a.comments * 5
        + case when a.battle then 30 else 0 end
        + live_fresh_boost(a.age_min, a.earlier))::numeric, 2) as score,
      live_fresh_boost(a.age_min, a.earlier) as fresh,
      coalesce(r.started_at, r.created_at) as started,
      lp.country, lp.city as place
    from live_rooms r
    join profiles p on p.id = r.host_id
    left join live_room_places lp on lp.room_id = r.id
    cross join lateral (
      select
        (select count(distinct v.user_id) from live_viewer_sessions v where v.room_id = r.id and v.left_at is null
           and v.last_seen_at > now() - interval '60 seconds' and v.user_id <> r.host_id) as viewers,
        (select count(*) from room_likes l where l.room_id = r.id and l.last_tap_at > now() - interval '5 minutes') as likers,
        (select coalesce(sum(g.total_coins), 0) from gift_transactions g where g.room_id = r.id
           and g.created_at >= coalesce(r.started_at, r.created_at)) as coins,
        (select coalesce(sum(g.total_coins), 0) from gift_transactions g where g.room_id = r.id
           and g.created_at > now() - interval '10 minutes') as coins_recent,
        (select count(*) from chat_messages c where c.room_id = r.id and c.created_at > now() - interval '10 minutes') as comments,
        exists(select 1 from pk_participants pp join pk_battles b on b.id = pp.battle_id
           where pp.room_id = r.id and b.phase in ('countdown','active','victory_lap')) as battle,
        (extract(epoch from (now() - coalesce(r.started_at, r.created_at))) / 60.0)::numeric as age_min,
        (select count(*) from (select 1 from live_rooms e where e.host_id = r.host_id and e.id <> r.id
           and not e.test_only and e.created_at < r.created_at limit 5) z) as earlier
    ) a
    where r.status = 'live' and r.media_state = 'live' and not r.test_only and p.closed_at is null
      and not is_live_banned(r.host_id) and not accounts_blocked(_actor, r.host_id)
    order by score desc
    limit 60
  ) x;
  return out;
end $$;
revoke all on function public.live_rank(uuid) from public, anon, authenticated;
grant execute on function public.live_rank(uuid) to service_role;
