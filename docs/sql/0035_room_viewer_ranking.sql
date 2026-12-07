-- Viewer ranking for a LIVE: current viewers (you included, the host excluded) with the coins
-- each has sent in this LIVE, highest first. Room access is checked for the caller.
CREATE OR REPLACE FUNCTION public.room_viewer_ranking(_actor uuid, _room uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE host uuid; out jsonb; BEGIN
  IF NOT public.can_access_live_room(_actor, _room) THEN
    RAISE EXCEPTION 'Room access denied' USING ERRCODE = '42501'; END IF;
  SELECT host_id INTO host FROM public.live_rooms WHERE id = _room;
  SELECT coalesce(jsonb_agg(x ORDER BY x.coins DESC, x.joined_at DESC), '[]'::jsonb) INTO out FROM (
    SELECT v.user_id, max(v.joined_at) AS joined_at, p.display_name AS name, p.username, p.avatar_url, p.level,
           coalesce((SELECT sum(t.total_coins) FROM public.gift_transactions t
                      WHERE t.room_id = _room AND t.sender_id = v.user_id), 0)::bigint AS coins
      FROM public.live_viewer_sessions v JOIN public.profiles p ON p.id = v.user_id
     WHERE v.room_id = _room AND v.left_at IS NULL AND v.last_seen_at > clock_timestamp() - interval '60 seconds'
       AND v.user_id <> host AND p.closed_at IS NULL AND NOT public.accounts_blocked(_actor, v.user_id)
     GROUP BY v.user_id, p.display_name, p.username, p.avatar_url, p.level
     ORDER BY 7 DESC, 2 DESC
     LIMIT 100) x;
  RETURN out;
END $$;
REVOKE ALL ON FUNCTION public.room_viewer_ranking(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.room_viewer_ranking(uuid, uuid) TO service_role;
