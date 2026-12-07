-- 0028: Applied as migration "voice_live_and_like_points".
-- 1) A voice-only LIVE is discoverable: the verified LiveKit webhook for ANY host track
--    (microphone or camera) marks the room's media live, not only a camera track. Before, voice
--    LIVEs stayed 'connecting', so they were missing from the LIVE list and no follower alert fired.
-- 2) During an active PK match, screen taps from followers of the host add 3 points per tap to
--    that host's score. Taps from people who do not follow the host only count as likes.
--    Taps are already limited server-side (max 30 per batch, one batch per 800 ms per user).
DO $$
DECLARE d text;
BEGIN
  d := pg_get_functiondef('public.record_media_event(text,text,text,text,bigint,text,boolean)'::regprocedure);
  d := replace(d,
    'IF _event=''track_published'' AND _identity=r.host_id::text AND _video AND NOT public.is_live_banned(r.host_id) THEN',
    'IF _event=''track_published'' AND _identity=r.host_id::text AND NOT public.is_live_banned(r.host_id) THEN');
  IF position('AND _video AND' in d) > 0 THEN RAISE EXCEPTION 'record_media_event anchor not found'; END IF;
  EXECUTE d;

  d := pg_get_functiondef('public.room_engage'::regproc);
  IF position('n * 3' in d) = 0 THEN
    d := replace(d, 'first_like boolean; BEGIN', 'first_like boolean; bid uuid; BEGIN');
    d := replace(d,
      '    UPDATE public.live_rooms SET like_count = like_count + n WHERE id = _room RETURNING like_count INTO r.like_count;',
      '    UPDATE public.live_rooms SET like_count = like_count + n WHERE id = _room RETURNING like_count INTO r.like_count;
    IF _actor <> r.host_id AND EXISTS (SELECT 1 FROM public.follows f WHERE f.follower_id = _actor AND f.followed_id = r.host_id) THEN
      UPDATE public.pk_participants pp SET score = pp.score + n * 3
        FROM public.pk_battles b
       WHERE pp.battle_id = b.id AND pp.room_id = _room AND b.phase = ''active'' AND b.ends_at > clock_timestamp()
      RETURNING pp.battle_id INTO bid;
      IF bid IS NOT NULL THEN PERFORM public.emit_battle_event(bid, ''score_updated''); END IF;
    END IF;');
    IF position('n * 3' in d) = 0 OR position('bid uuid' in d) = 0 THEN RAISE EXCEPTION 'room_engage anchors not found'; END IF;
    EXECUTE d;
  END IF;
END $$;
