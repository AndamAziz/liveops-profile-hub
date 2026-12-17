-- Morning dashboard for the owner (Admin → Analytics, migration admin_daily_report).
-- Days are Baghdad days. "Active" = did something: watched or joined a LIVE, liked, commented,
-- sent a gift, watched a video, followed, posted a video, story or comment, or hosted a LIVE
-- (opening the app alone is not counted). Read-only, admin-checked, service-only.
create or replace function public.admin_daily_report(_actor uuid, _days integer default 14)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  days int := least(greatest(coalesce(_days, 14), 1), 60);
  today date := (now() at time zone 'Asia/Baghdad')::date;
  since timestamptz;
  out jsonb;
begin
  if not public.has_role(_actor, 'admin') then raise exception 'Admin required' using errcode = '42501'; end if;
  since := ((today - (greatest(days, 30) - 1))::timestamp at time zone 'Asia/Baghdad');
  with act as (
    select a.user_id, (a.at at time zone 'Asia/Baghdad')::date as day from (
      select user_id, joined_at as at from live_viewer_sessions where joined_at >= since
      union all select user_id, last_seen_at from live_viewer_sessions where last_seen_at >= since
      union all select user_id, joined_at from live_participants where joined_at >= since
      union all select user_id, created_at from chat_messages where created_at >= since
      union all select sender_id, created_at from gift_transactions where created_at >= since
      union all select viewer_id, created_at from video_views where created_at >= since
      union all select user_id, last_tap_at from room_likes where last_tap_at >= since
      union all select follower_id, created_at from follows where created_at >= since
      union all select author_id, created_at from videos where created_at >= since
      union all select author_id, created_at from video_comments where created_at >= since
      union all select user_id, created_at from stories where created_at >= since
      union all select host_id, coalesce(started_at, created_at) from live_rooms
        where not test_only and coalesce(started_at, created_at) >= since
    ) a where a.user_id is not null
  ),
  joined as (
    select id, (created_at at time zone 'Asia/Baghdad')::date as day from profiles where created_at >= since
  ),
  lives as (
    select r.id, r.host_id, (coalesce(r.started_at, r.created_at) at time zone 'Asia/Baghdad')::date as day,
      extract(epoch from (coalesce(r.ended_at, now()) - coalesce(r.started_at, r.created_at))) / 60.0 as minutes,
      (select count(distinct v.user_id) from live_viewer_sessions v where v.room_id = r.id and v.user_id <> r.host_id) as viewers
    from live_rooms r where not r.test_only and coalesce(r.started_at, r.created_at) >= since
  ),
  gifts as (
    select (created_at at time zone 'Asia/Baghdad')::date as day, total_coins, app_fee
    from gift_transactions where created_at >= since
  ),
  views as (
    select (w.created_at at time zone 'Asia/Baghdad')::date as day, w.completed,
      least(1, w.watched_ms / nullif(v.duration_seconds * 1000, 0)) as share
    from video_views w join videos v on v.id = w.video_id where w.created_at >= since
  ),
  cal as (select (today - g)::date as day from generate_series(0, days - 1) g),
  per_day as (
    select c.day,
      (select count(distinct a.user_id) from act a where a.day = c.day) as active,
      (select count(*) from joined j where j.day = c.day) as new,
      (select count(*) from lives l where l.day = c.day) as lives,
      (select count(distinct l.host_id) from lives l where l.day = c.day) as hosts,
      (select count(*) from gifts g where g.day = c.day) as gifts,
      (select coalesce(sum(g.total_coins), 0) from gifts g where g.day = c.day) as coins,
      (select coalesce(sum(g.app_fee), 0) from gifts g where g.day = c.day) as fee,
      (select count(*) from views w where w.day = c.day) as views
    from cal c
  ),
  cohort as (
    select j.id, j.day from joined j where j.day between today - 8 and today - 2
  )
  select jsonb_build_object(
    'today', (select to_jsonb(p) - 'day' from per_day p where p.day = today),
    'yesterday', (select to_jsonb(p) - 'day' from per_day p where p.day = today - 1),
    'week', jsonb_build_object(
      'active', (select count(distinct user_id) from act where day > today - 7),
      'new', (select count(*) from joined where day > today - 7),
      'lives', (select count(*) from lives where day > today - 7),
      'hosts', (select count(distinct host_id) from lives where day > today - 7),
      'no_viewers_pct', (select round(100.0 * count(*) filter (where viewers = 0) / nullif(count(*), 0)) from lives where day > today - 7),
      'median_minutes', (select round(percentile_cont(0.5) within group (order by minutes)::numeric, 1) from lives where day > today - 7),
      'gifts', (select count(*) from gifts where day > today - 7),
      'coins', (select coalesce(sum(total_coins), 0) from gifts where day > today - 7),
      'fee', (select coalesce(sum(app_fee), 0) from gifts where day > today - 7),
      'resold', (select coalesce(sum(amount), 0) from reseller_transfers where created_at >= ((today - 6)::timestamp at time zone 'Asia/Baghdad')),
      'buyers', (select count(distinct customer_id) from reseller_transfers where created_at >= ((today - 6)::timestamp at time zone 'Asia/Baghdad')),
      'videos', (select count(*) from videos where deleted_at is null and created_at >= ((today - 6)::timestamp at time zone 'Asia/Baghdad')),
      'views', (select count(*) from views where day > today - 7),
      'watch_pct', (select round(100 * avg(share)) from views where day > today - 7 and share is not null),
      'completed_pct', (select round(100.0 * count(*) filter (where completed) / nullif(count(*), 0)) from views where day > today - 7)
    ),
    'month_active', (select count(distinct user_id) from act where day > today - 30),
    'return', jsonb_build_object(
      'joined', (select count(*) from cohort),
      'back', (select count(*) from cohort c where exists(select 1 from act a where a.user_id = c.id and a.day = c.day + 1))
    ),
    'push', jsonb_build_object(
      'devices', (select count(*) from push_subscriptions),
      'people', (select count(distinct user_id) from push_subscriptions)
    ),
    'days', (select coalesce(jsonb_agg(to_jsonb(p) order by p.day desc), '[]'::jsonb) from per_day p)
  ) into out;
  return out;
end $$;
revoke all on function public.admin_daily_report(uuid, integer) from public, anon, authenticated;
grant execute on function public.admin_daily_report(uuid, integer) to service_role;
