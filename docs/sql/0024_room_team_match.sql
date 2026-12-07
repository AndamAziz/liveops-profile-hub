-- 0024: team match between the people on the mic, and gifts to mic guests.
-- Applied as migration "room_team_match".
--   * A viewer may send a gift to the host or to any guest who is on the mic in that room
--     (the guest receives the coins, as on TikTok). PK scoring still counts the host only.
--   * The host or a LIVE admin splits the people on the mic (host included if chosen) into
--     two teams for 1-15 minutes. Every coin gifted to a team member during the match counts
--     for that team; the higher team wins. Finishing is lazy and idempotent: room reads close
--     an expired match, so no worker or connected client is needed.
CREATE TABLE IF NOT EXISTS public.room_team_matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.live_rooms(id) ON DELETE CASCADE,
  started_by uuid NOT NULL REFERENCES public.profiles(id),
  phase text NOT NULL DEFAULT 'active' CHECK (phase IN ('active','ended','stopped')),
  starts_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  ends_at timestamptz NOT NULL,
  finished_at timestamptz,
  winner_team smallint CHECK (winner_team IN (1,2)),
  result text CHECK (result IN ('winner','draw','stopped')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at)
);
CREATE UNIQUE INDEX IF NOT EXISTS room_team_matches_one_active ON public.room_team_matches(room_id) WHERE phase = 'active';
CREATE INDEX IF NOT EXISTS room_team_matches_room_recent ON public.room_team_matches(room_id, created_at DESC);
CREATE TABLE IF NOT EXISTS public.room_team_members (
  match_id uuid NOT NULL REFERENCES public.room_team_matches(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id),
  team smallint NOT NULL CHECK (team IN (1,2)),
  score bigint NOT NULL DEFAULT 0 CHECK (score >= 0),
  PRIMARY KEY (match_id, user_id)
);
ALTER TABLE public.room_team_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_team_members ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.room_team_matches, public.room_team_members FROM anon, authenticated;

-- Close expired matches of a room and pick the winner team.
CREATE OR REPLACE FUNCTION public.finish_team_matches(_room uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE m public.room_team_matches%ROWTYPE; a bigint; b bigint;
BEGIN
  FOR m IN SELECT * FROM public.room_team_matches
            WHERE room_id = _room AND phase = 'active' AND ends_at <= clock_timestamp() FOR UPDATE LOOP
    SELECT coalesce(sum(score) FILTER (WHERE team = 1), 0), coalesce(sum(score) FILTER (WHERE team = 2), 0)
      INTO a, b FROM public.room_team_members WHERE match_id = m.id;
    UPDATE public.room_team_matches
       SET phase = 'ended', finished_at = m.ends_at,
           result = CASE WHEN a = b THEN 'draw' ELSE 'winner' END,
           winner_team = CASE WHEN a > b THEN 1 WHEN b > a THEN 2 END
     WHERE id = m.id;
    PERFORM realtime.send('{}'::jsonb, 'changed', 'room:' || _room::text, true);
  END LOOP;
END $$;

-- Start or stop a team match (host or LIVE admin of the room).
-- _teams: [{"user_id": uuid, "team": 1|2}, ...]; each member is the host or on the mic.
CREATE OR REPLACE FUNCTION public.team_match_action(_actor uuid, _room uuid, _action text,
  _teams jsonb DEFAULT '[]'::jsonb, _seconds integer DEFAULT 180)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r public.live_rooms%ROWTYPE; m public.room_team_matches%ROWTYPE; member jsonb; uid uuid; tm smallint;
BEGIN
  IF _action NOT IN ('start','stop') THEN RAISE EXCEPTION 'Invalid action' USING ERRCODE = '22023'; END IF;
  SELECT * INTO r FROM public.live_rooms WHERE id = _room FOR UPDATE;
  IF r.id IS NULL OR r.status <> 'live' THEN RAISE EXCEPTION 'Room unavailable' USING ERRCODE = '22023'; END IF;
  IF NOT (r.host_id = _actor OR public.can_moderate_room(_actor, _room)) OR public.is_live_banned(_actor) THEN
    RAISE EXCEPTION 'Host or LIVE admin required' USING ERRCODE = '42501';
  END IF;
  PERFORM public.finish_team_matches(_room);
  IF _action = 'stop' THEN
    UPDATE public.room_team_matches SET phase = 'stopped', result = 'stopped', finished_at = clock_timestamp()
     WHERE room_id = _room AND phase = 'active' RETURNING * INTO m;
    PERFORM realtime.send('{}'::jsonb, 'changed', 'room:' || _room::text, true);
    RETURN jsonb_build_object('matchId', m.id, 'phase', 'stopped');
  END IF;
  IF EXISTS (SELECT 1 FROM public.room_team_matches WHERE room_id = _room AND phase = 'active') THEN
    RAISE EXCEPTION 'A team match is already running' USING ERRCODE = '22023';
  END IF;
  IF _seconds IS NULL OR _seconds NOT BETWEEN 60 AND 900 THEN RAISE EXCEPTION 'Invalid duration' USING ERRCODE = '22023'; END IF;
  IF jsonb_typeof(_teams) <> 'array' OR jsonb_array_length(_teams) NOT BETWEEN 2 AND 11 THEN
    RAISE EXCEPTION 'Choose 2 to 11 people' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.room_team_matches(room_id, started_by, ends_at)
  VALUES (_room, _actor, clock_timestamp() + make_interval(secs => _seconds)) RETURNING * INTO m;
  FOR member IN SELECT * FROM jsonb_array_elements(_teams) LOOP
    uid := (member->>'user_id')::uuid; tm := (member->>'team')::smallint;
    IF tm NOT IN (1,2) THEN RAISE EXCEPTION 'Invalid team' USING ERRCODE = '22023'; END IF;
    IF NOT (uid = r.host_id OR EXISTS (SELECT 1 FROM public.live_seats s
              WHERE s.room_id = _room AND s.user_id = uid AND s.status = 'active')) THEN
      RAISE EXCEPTION 'Only people on the mic can play' USING ERRCODE = '22023';
    END IF;
    INSERT INTO public.room_team_members(match_id, user_id, team) VALUES (m.id, uid, tm);
  END LOOP;
  IF NOT EXISTS (SELECT 1 FROM public.room_team_members WHERE match_id = m.id AND team = 1)
     OR NOT EXISTS (SELECT 1 FROM public.room_team_members WHERE match_id = m.id AND team = 2) THEN
    RAISE EXCEPTION 'Each team needs at least one person' USING ERRCODE = '22023';
  END IF;
  PERFORM realtime.send('{}'::jsonb, 'changed', 'room:' || _room::text, true);
  RETURN jsonb_build_object('matchId', m.id, 'phase', 'active', 'endsAt', m.ends_at);
END $$;
REVOKE ALL ON FUNCTION public.finish_team_matches(uuid), public.team_match_action(uuid, uuid, text, jsonb, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finish_team_matches(uuid), public.team_match_action(uuid, uuid, text, jsonb, integer)
  TO service_role;

-- process_gift: mic guests can receive gifts; gifts to team members score for their team.
DO $$
DECLARE d text;
BEGIN
  d := pg_get_functiondef('public.process_gift(uuid,uuid,uuid,uuid,integer,uuid,uuid)'::regprocedure);
  d := replace(d,
    'PERFORM 1 FROM public.live_rooms WHERE id=_room_id AND host_id=_recipient_id AND status=''live'' FOR SHARE;',
    'PERFORM 1 FROM public.live_rooms r WHERE r.id=_room_id AND r.status=''live'' AND (r.host_id=_recipient_id OR EXISTS(SELECT 1 FROM public.live_seats s WHERE s.room_id=r.id AND s.user_id=_recipient_id AND s.status=''active'')) FOR SHARE OF r;');
  d := replace(d,
    'INSERT INTO public.audit_logs(actor_id,action,entity_type,entity_id,metadata) VALUES(_sender_id,''gift.sent''',
    'UPDATE public.room_team_members m SET score=m.score+total FROM public.room_team_matches t WHERE t.id=m.match_id AND t.room_id=_room_id AND t.phase=''active'' AND t.ends_at>clock_timestamp() AND m.user_id=_recipient_id;
IF FOUND THEN PERFORM realtime.send(''{}''::jsonb,''changed'',''room:''||_room_id::text,true); END IF;
INSERT INTO public.audit_logs(actor_id,action,entity_type,entity_id,metadata) VALUES(_sender_id,''gift.sent''');
  IF position('live_seats s WHERE s.room_id=r.id' in d) = 0 OR position('room_team_members' in d) = 0 THEN
    RAISE EXCEPTION 'process_gift anchors not found';
  END IF;
  EXECUTE d;
END $$;

-- room_presentation: the current (or just finished) team match.
DO $$
DECLARE d text;
BEGIN
  d := pg_get_functiondef('public.room_presentation(uuid,uuid)'::regprocedure);
  d := replace(d, 's:=public.live_snapshot(_actor,_room);',
    'PERFORM public.finish_team_matches(_room);
s:=public.live_snapshot(_actor,_room);');
  d := replace(d,
    '''admins'',(SELECT coalesce(jsonb_agg(m.user_id),''[]''::jsonb) FROM public.host_moderators m WHERE m.host_id=r.host_id))',
    '''admins'',(SELECT coalesce(jsonb_agg(m.user_id),''[]''::jsonb) FROM public.host_moderators m WHERE m.host_id=r.host_id),
  ''team'',(SELECT jsonb_build_object(''id'',t.id,''phase'',t.phase,''ends_at'',t.ends_at,''result'',t.result,''winner_team'',t.winner_team,
     ''members'',coalesce((SELECT jsonb_agg(jsonb_build_object(''user_id'',tm.user_id,''team'',tm.team,''score'',tm.score,''name'',pp.display_name,''avatar_url'',pp.avatar_url) ORDER BY tm.team,tm.score DESC)
       FROM public.room_team_members tm JOIN public.profiles pp ON pp.id=tm.user_id WHERE tm.match_id=t.id),''[]''::jsonb))
     FROM public.room_team_matches t WHERE t.room_id=_room AND (t.phase=''active'' OR t.finished_at>clock_timestamp()-interval ''20 seconds'')
     ORDER BY t.created_at DESC LIMIT 1))');
  IF position('finish_team_matches' in d) = 0 OR position('''team''' in d) = 0 THEN
    RAISE EXCEPTION 'room_presentation anchors not found';
  END IF;
  EXECUTE d;
END $$;
