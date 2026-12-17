-- Likes are never turned away while gifts are being sent (owner, Dec 2026: during big gifts
-- people's taps were not counted). Every gift holds the LIVE's row FOR SHARE for its whole
-- transaction (process_gift), and a like had to UPDATE that row (like_count): during a burst of
-- gifts each like waited 1.5s (lock_timeout) and came back accepted 0, again and again.
-- Now a like never waits on the room row: when it is busy, the like goes into the service-only
-- live_like_backlog and is added to like_count by the next like that gets the row, or within
-- 15 seconds by the pg_cron job kt-fold-likes (fold_live_likes). The answer (and the public
-- likes_updated signal) already counts the backlog. A busy PK participant row (a gift scoring)
-- skips that batch's like points only; they stay available for the follower's next likes.

CREATE TABLE IF NOT EXISTS public.live_like_backlog (
  id bigserial PRIMARY KEY,
  room_id uuid NOT NULL REFERENCES public.live_rooms(id) ON DELETE CASCADE,
  n integer NOT NULL CHECK (n > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS live_like_backlog_room_idx ON public.live_like_backlog(room_id);
ALTER TABLE public.live_like_backlog ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.live_like_backlog FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.live_like_backlog_id_seq FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.fold_live_likes()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE rid uuid; extra bigint; done integer := 0;
BEGIN
  PERFORM set_config('kt.quiet_ring', 'on', true);
  FOR rid IN SELECT DISTINCT room_id FROM public.live_like_backlog LOOP
    PERFORM 1 FROM public.live_rooms WHERE id = rid FOR NO KEY UPDATE SKIP LOCKED;
    CONTINUE WHEN NOT FOUND;
    WITH gone AS (DELETE FROM public.live_like_backlog WHERE room_id = rid RETURNING n)
    SELECT coalesce(sum(n), 0) INTO extra FROM gone;
    IF extra > 0 THEN
      UPDATE public.live_rooms SET like_count = like_count + extra WHERE id = rid;
      done := done + 1;
    END IF;
  END LOOP;
  PERFORM set_config('kt.quiet_ring', 'off', true);
  RETURN done;
END $function$;
REVOKE ALL ON FUNCTION public.fold_live_likes() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fold_live_likes() TO service_role;

CREATE OR REPLACE FUNCTION public.room_engage(_actor uuid, _room uuid, _kind text, _count integer DEFAULT 1, _layout text DEFAULT NULL::text, _background text DEFAULT NULL::text, _target uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE r public.live_rooms%ROWTYPE; prev public.room_likes%ROWTYPE; n integer; first_like boolean; bid uuid; mine bigint; used integer; extra bigint; BEGIN
  IF NOT public.can_access_live_room(_actor, _room) THEN RAISE EXCEPTION 'Room access denied' USING ERRCODE = '42501'; END IF;
  SELECT * INTO r FROM public.live_rooms WHERE id = _room AND status = 'live';
  IF NOT FOUND THEN RAISE EXCEPTION 'Room not live' USING ERRCODE = '22023'; END IF;
  IF _kind = 'tap' THEN
    n := least(greatest(coalesce(_count, 1), 1), 30);
    -- Likes are many and cosmetic: they never wait on a busy room row (gifts hold it FOR SHARE,
    -- a PK ending, a media webhook), never ring every client of the room for each like.
    PERFORM set_config('lock_timeout', '1500ms', true);
    PERFORM set_config('kt.quiet_ring', 'on', true);
    BEGIN
      SELECT * INTO prev FROM public.room_likes WHERE room_id = _room AND user_id = _actor FOR UPDATE;
      first_like := NOT FOUND;
      IF NOT first_like AND prev.last_tap_at > clock_timestamp() - interval '400 milliseconds' THEN
        PERFORM set_config('kt.quiet_ring', 'off', true);
        RETURN jsonb_build_object('likes', r.like_count, 'accepted', 0, 'mine', prev.taps);
      END IF;
      INSERT INTO public.room_likes(room_id, user_id, taps, last_tap_at) VALUES (_room, _actor, n, clock_timestamp())
      ON CONFLICT (room_id, user_id) DO UPDATE SET taps = public.room_likes.taps + n, last_tap_at = clock_timestamp()
      RETURNING taps INTO mine;
      IF _actor <> r.host_id AND EXISTS (SELECT 1 FROM public.follows f WHERE f.follower_id = _actor AND f.followed_id = r.host_id) THEN
        SELECT b.id INTO bid FROM public.pk_participants pp JOIN public.pk_battles b ON b.id = pp.battle_id
         WHERE pp.room_id = _room AND b.phase = 'active' AND b.ends_at > clock_timestamp() LIMIT 1;
        IF bid IS NOT NULL THEN
          SELECT likes INTO used FROM public.pk_like_points WHERE battle_id = bid AND user_id = _actor;
          used := least(n, 10 - coalesce(used, 0));
          -- A gift scoring on this side holds the participant row: skip this batch's points
          -- (the follower keeps them for the next likes) instead of waiting.
          IF used > 0 THEN
            PERFORM 1 FROM public.pk_participants WHERE battle_id = bid AND room_id = _room FOR NO KEY UPDATE SKIP LOCKED;
            IF NOT FOUND THEN used := 0; END IF;
          END IF;
          IF used > 0 THEN
            INSERT INTO public.pk_like_points AS l (battle_id, user_id, likes) VALUES (bid, _actor, used)
            ON CONFLICT (battle_id, user_id) DO UPDATE SET likes = l.likes + excluded.likes;
            UPDATE public.pk_participants SET score = score + used * 5 WHERE battle_id = bid AND room_id = _room;
          ELSE
            bid := NULL;
          END IF;
        END IF;
        -- Like points reach the other rooms with the next score signal (gifts always signal).
        IF bid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.live_events e WHERE e.room_id = _room
             AND e.event_type = 'score_updated' AND e.created_at > clock_timestamp() - interval '1 second') THEN
          PERFORM public.emit_battle_event(bid, 'score_updated');
        END IF;
      END IF;
      IF first_like THEN
        INSERT INTO public.live_events(room_id, event_type, payload) VALUES (_room, 'room_liked', public.room_event_member(_actor));
      END IF;
      -- The room row only when it is free; otherwise the like waits in the backlog (folded by
      -- the next like that gets the row, or by kt-fold-likes within 15s).
      PERFORM 1 FROM public.live_rooms WHERE id = _room FOR NO KEY UPDATE SKIP LOCKED;
      IF FOUND THEN
        WITH gone AS (DELETE FROM public.live_like_backlog WHERE room_id = _room RETURNING live_like_backlog.n)
        SELECT coalesce(sum(gone.n), 0) INTO extra FROM gone;
        UPDATE public.live_rooms SET like_count = like_count + n + extra WHERE id = _room RETURNING like_count INTO r.like_count;
      ELSE
        INSERT INTO public.live_like_backlog(room_id, n) VALUES (_room, n);
        SELECT r.like_count + coalesce(sum(b.n), 0) INTO r.like_count FROM public.live_like_backlog b WHERE b.room_id = _room;
      END IF;
    EXCEPTION WHEN lock_not_available THEN
      PERFORM set_config('kt.quiet_ring', 'off', true);
      RETURN jsonb_build_object('likes', r.like_count, 'accepted', 0);
    END;
    PERFORM set_config('kt.quiet_ring', 'off', true);
    PERFORM realtime.send(jsonb_build_object('likes', r.like_count, 'n', n, 'userId', _actor, 'serverTime', clock_timestamp()), 'likes_updated', 'room:' || _room::text, true);
    RETURN jsonb_build_object('likes', r.like_count, 'accepted', n, 'mine', mine);
  ELSIF _kind = 'share' THEN
    UPDATE public.live_rooms SET share_count = share_count + 1 WHERE id = _room RETURNING share_count INTO r.share_count;
    IF NOT EXISTS (SELECT 1 FROM public.live_events WHERE room_id = _room AND event_type = 'room_shared'
        AND payload->>'userId' = _actor::text AND created_at > clock_timestamp() - interval '10 minutes') THEN
      INSERT INTO public.live_events(room_id, event_type, payload) VALUES (_room, 'room_shared', public.room_event_member(_actor));
      PERFORM realtime.send('{}'::jsonb, 'changed', 'room:' || _room::text, true);
    END IF;
    RETURN jsonb_build_object('shares', r.share_count);
  ELSIF _kind = 'layout' THEN
    IF r.host_id <> _actor THEN RAISE EXCEPTION 'Host required' USING ERRCODE = '42501'; END IF;
    IF _layout IS NULL OR _layout NOT IN ('panel','grid','full','fixed','spotlight','roundtable') THEN RAISE EXCEPTION 'Invalid layout' USING ERRCODE = '22023'; END IF;
    UPDATE public.live_rooms SET stage_layout = _layout WHERE id = _room;
    PERFORM realtime.send('{}'::jsonb, 'changed', 'room:' || _room::text, true);
    RETURN jsonb_build_object('layout', _layout);
  ELSIF _kind = 'background' THEN
    -- The host's (or an on-mic guest's) background picture, own avatar-bucket folder only; NULL removes it.
    IF r.host_id <> _actor AND NOT EXISTS (SELECT 1 FROM public.live_seats s WHERE s.room_id = _room AND s.user_id = _actor AND s.status = 'active') THEN
      RAISE EXCEPTION 'Seat required' USING ERRCODE = '42501';
    END IF;
    IF _background IS NOT NULL AND (char_length(_background) > 500 OR _background !~ ('^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/profile-avatars/' || _actor::text || '/[A-Za-z0-9._-]+$')) THEN
      RAISE EXCEPTION 'Invalid background' USING ERRCODE = '22023';
    END IF;
    IF r.host_id = _actor THEN
      UPDATE public.live_rooms SET background_url = _background WHERE id = _room;
    ELSE
      UPDATE public.live_seats SET background_url = _background, updated_at = clock_timestamp()
       WHERE room_id = _room AND user_id = _actor AND status = 'active';
    END IF;
    PERFORM realtime.send('{}'::jsonb, 'changed', 'room:' || _room::text, true);
    RETURN jsonb_build_object('background', _background);
  ELSIF _kind = 'feature' THEN
    -- The host makes one mic guest big (they swap places with the host); NULL puts the host back.
    IF r.host_id <> _actor THEN RAISE EXCEPTION 'Host required' USING ERRCODE = '42501'; END IF;
    IF _target IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.live_seats s WHERE s.room_id = _room AND s.user_id = _target AND s.status = 'active') THEN
      RAISE EXCEPTION 'Seat required' USING ERRCODE = '22023';
    END IF;
    UPDATE public.live_rooms SET featured_user_id = _target WHERE id = _room;
    PERFORM realtime.send('{}'::jsonb, 'changed', 'room:' || _room::text, true);
    RETURN jsonb_build_object('featured', _target);
  END IF;
  RAISE EXCEPTION 'Invalid action' USING ERRCODE = '22023';
END; $function$;

SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'kt-fold-likes';
SELECT cron.schedule('kt-fold-likes', '15 seconds', 'SELECT public.fold_live_likes()');
