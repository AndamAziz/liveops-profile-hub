-- LIVE ranking for the home feed (reference copy of the migration `live_rank`).
-- Activity = people watching now, people liking in the last 5 minutes, all likes, gift coins
-- (last 10 minutes weigh most), comments in the last 10 minutes, and a running PK.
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
        + case when a.battle then 30 else 0 end)::numeric, 2) as score,
      coalesce(r.started_at, r.created_at) as started
    from live_rooms r
    join profiles p on p.id = r.host_id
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
           where pp.room_id = r.id and b.phase in ('countdown','active','victory_lap')) as battle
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
