-- City LIVEs (reference copy of the migration `city_lives`).
-- A person may choose one city (Erbil, Sulaymaniyah, Duhok, Kirkuk or Europe) in Settings;
-- only the city name is kept, never a location, and nobody has one unless they choose it.
-- live_rank returns the host's city (additive `city`), so the LIVE page can show a section
-- per city. The table is service-only; the server reads and writes it for the caller only.
create table if not exists public.profile_cities (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  city text not null check (city in ('erbil','sulaymaniyah','duhok','kirkuk','europe')),
  updated_at timestamptz not null default now()
);
alter table public.profile_cities enable row level security;
revoke all on public.profile_cities from public, anon, authenticated;
grant all on public.profile_cities to service_role;

create or replace function public.get_my_city(_actor uuid)
returns text language sql stable security definer set search_path = public as $$
  select city from profile_cities where user_id = _actor
$$;

create or replace function public.set_my_city(_actor uuid, _city text)
returns text language plpgsql security definer set search_path = public as $$
declare c text := nullif(lower(trim(coalesce(_city, ''))), '');
begin
  if not exists (select 1 from profiles where id = _actor and closed_at is null) then
    raise exception 'Account unavailable' using errcode = '42501';
  end if;
  if c is null then
    delete from profile_cities where user_id = _actor;
    return null;
  end if;
  if c not in ('erbil','sulaymaniyah','duhok','kirkuk','europe') then
    raise exception 'Invalid city' using errcode = '22023';
  end if;
  insert into profile_cities (user_id, city) values (_actor, c)
  on conflict (user_id) do update set city = excluded.city, updated_at = now();
  return c;
end $$;

revoke all on function public.get_my_city(uuid) from public, anon, authenticated;
revoke all on function public.set_my_city(uuid, text) from public, anon, authenticated;
grant execute on function public.get_my_city(uuid) to service_role;
grant execute on function public.set_my_city(uuid, text) to service_role;

-- live_rank as in deploy/search/live-rank.sql, plus the host's chosen city (additive `city`).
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
      pc.city
    from live_rooms r
    join profiles p on p.id = r.host_id
    left join profile_cities pc on pc.user_id = r.host_id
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

-- Closing an account (profiles are tombstoned, not deleted) also forgets the chosen city.
create or replace function public.profile_cities_forget_closed()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.closed_at is not null and old.closed_at is null then
    delete from profile_cities where user_id = new.id;
  end if;
  return new;
end $$;
revoke all on function public.profile_cities_forget_closed() from public, anon, authenticated;
drop trigger if exists profiles_forget_city on public.profiles;
create trigger profiles_forget_city after update of closed_at on public.profiles
  for each row execute function public.profile_cities_forget_closed();
