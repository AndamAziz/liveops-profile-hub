-- LIVE reports for hosts: coins, gifts, likes, views, peak viewers, comments and new followers per LIVE.

-- Detailed report for one LIVE. Only its host (or an administrator) may read it.
CREATE OR REPLACE FUNCTION public.live_room_report(_actor uuid, _room uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r public.live_rooms%ROWTYPE; until timestamptz; out jsonb; peak integer; BEGIN
  SELECT * INTO r FROM public.live_rooms WHERE id = _room;
  IF NOT FOUND OR (r.host_id <> _actor AND NOT public.has_role(_actor, 'admin')) THEN
    RAISE EXCEPTION 'Room owner required' USING ERRCODE = '42501'; END IF;
  until := coalesce(r.ended_at, clock_timestamp());
  -- Peak concurrent viewers: sweep viewer sessions (an abandoned session counts until its lease expired).
  SELECT coalesce(max(running), 0) INTO peak FROM (
    SELECT sum(delta) OVER (ORDER BY at, delta) AS running FROM (
      SELECT joined_at AS at, 1 AS delta FROM public.live_viewer_sessions WHERE room_id = _room AND user_id <> r.host_id
      UNION ALL
      SELECT least(coalesce(left_at, until), last_seen_at + interval '60 seconds'), -1
        FROM public.live_viewer_sessions WHERE room_id = _room AND user_id <> r.host_id) e) s;
  SELECT jsonb_build_object(
    'id', r.id, 'title', r.title, 'status', r.status, 'started_at', r.started_at, 'ended_at', r.ended_at,
    'duration_seconds', greatest(0, floor(extract(epoch FROM until - r.started_at)))::bigint,
    'coins', (SELECT coalesce(sum(total_coins), 0) FROM public.gift_transactions WHERE room_id = _room AND recipient_id = r.host_id),
    'gifts', (SELECT coalesce(sum(quantity), 0) FROM public.gift_transactions WHERE room_id = _room AND recipient_id = r.host_id),
    'gifters', (SELECT count(DISTINCT sender_id) FROM public.gift_transactions WHERE room_id = _room AND recipient_id = r.host_id),
    'likes', coalesce(r.like_count, 0),
    'likers', (SELECT count(*) FROM public.room_likes WHERE room_id = _room AND user_id <> r.host_id),
    'views', (SELECT count(DISTINCT user_id) FROM public.live_viewer_sessions WHERE room_id = _room AND user_id <> r.host_id),
    'peak_viewers', peak,
    'comments', (SELECT count(*) FROM public.chat_messages WHERE room_id = _room),
    'shares', coalesce(r.share_count, 0),
    'new_followers', (SELECT count(*) FROM public.follows WHERE followed_id = r.host_id AND created_at BETWEEN r.started_at AND until),
    'top_gifters', (SELECT coalesce(jsonb_agg(t ORDER BY t.coins DESC), '[]'::jsonb) FROM (
        SELECT g.sender_id AS id, p.display_name AS name, p.username, p.avatar_url, p.level, sum(g.total_coins) AS coins
          FROM public.gift_transactions g JOIN public.profiles p ON p.id = g.sender_id
         WHERE g.room_id = _room AND g.recipient_id = r.host_id
         GROUP BY g.sender_id, p.display_name, p.username, p.avatar_url, p.level
         ORDER BY sum(g.total_coins) DESC LIMIT 3) t)
  ) INTO out;
  RETURN out;
END $$;
REVOKE ALL ON FUNCTION public.live_room_report(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.live_room_report(uuid, uuid) TO service_role;

-- The caller's recent LIVEs with headline numbers (for the list in Settings).
CREATE OR REPLACE FUNCTION public.my_live_reports(_actor uuid, _limit integer DEFAULT 20)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT coalesce(jsonb_agg(x ORDER BY x.started_at DESC), '[]'::jsonb) FROM (
    SELECT r.id, r.title, r.status, r.started_at, r.ended_at,
      greatest(0, floor(extract(epoch FROM coalesce(r.ended_at, clock_timestamp()) - r.started_at)))::bigint AS duration_seconds,
      (SELECT coalesce(sum(total_coins), 0) FROM public.gift_transactions g WHERE g.room_id = r.id AND g.recipient_id = r.host_id) AS coins,
      coalesce(r.like_count, 0) AS likes,
      (SELECT count(DISTINCT user_id) FROM public.live_viewer_sessions v WHERE v.room_id = r.id AND v.user_id <> r.host_id) AS views
    FROM public.live_rooms r
    WHERE r.host_id = _actor
    ORDER BY r.started_at DESC
    LIMIT least(greatest(coalesce(_limit, 20), 1), 50)) x;
$$;
REVOKE ALL ON FUNCTION public.my_live_reports(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.my_live_reports(uuid, integer) TO service_role;
