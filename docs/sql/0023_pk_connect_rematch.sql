-- 0023: PK hosts connect side by side first; a match is optional and can be replayed.
-- Applied as migration "pk_connect_rematch".
--   invite + accept      -> phase 'connected' (both hosts on screen, no scoring, no timer)
--   match_request        -> asks the other host; when both asked, a NEW battle row starts
--                           (countdown -> active -> victory_lap), so every match has fresh
--                           scores and supporters
--   after the victory lap -> back to 'connected' (rematch or leave)
--   disconnect            -> either host ends the connection
-- Random matching (queue_join) still starts a match straight after acceptance.
ALTER TABLE public.pk_battles DROP CONSTRAINT IF EXISTS pk_battles_phase_check;
ALTER TABLE public.pk_battles ADD CONSTRAINT pk_battles_phase_check CHECK (phase = ANY (ARRAY[
  'invited','declined','expired','connected','countdown','active','victory_lap','ended','stopped']));
ALTER TABLE public.pk_battles
  ADD COLUMN IF NOT EXISTS link_mode text NOT NULL DEFAULT 'match',
  ADD COLUMN IF NOT EXISTS match_requested_by uuid REFERENCES public.profiles(id),
  ADD COLUMN IF NOT EXISTS match_requested_at timestamptz;
DO $$ BEGIN
  ALTER TABLE public.pk_battles ADD CONSTRAINT pk_battles_link_mode_check CHECK (link_mode IN ('match','connect'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 'connected' makes a host busy, like a running match.
DO $$
DECLARE f text; d text;
BEGIN
  FOREACH f IN ARRAY ARRAY['assert_pk_host','pk_candidates','end_community_room','host_battle_inbox'] LOOP
    d := pg_get_functiondef(('public.'||f)::regproc);
    d := replace(d, '(''invited'',''countdown'',''active'',''victory_lap'')', '(''invited'',''connected'',''countdown'',''active'',''victory_lap'')');
    IF position('''connected''' in d) = 0 THEN RAISE EXCEPTION '% phase list not found', f; END IF;
    EXECUTE d;
  END LOOP;
END $$;

-- finish_pk_battle: a connection ends when either room is no longer live; a finished
-- victory lap returns the hosts to 'connected' instead of ending.
DO $$
DECLARE d text;
BEGIN
  d := pg_get_functiondef('public.finish_pk_battle(uuid,boolean,uuid)'::regprocedure);
  d := replace(d,
    'IF b.phase=''victory_lap'' AND coalesce(b.victory_ends_at,b.ends_at)<=clock_timestamp() THEN UPDATE public.pk_battles SET phase=''ended'',status=''completed'',finished_at=clock_timestamp() WHERE id=_battle_id; PERFORM public.emit_battle_event(_battle_id,''battle_ended''); PERFORM public.clear_battle_jobs(_battle_id); END IF;',
    'IF b.phase=''victory_lap'' AND coalesce(b.victory_ends_at,b.ends_at)<=clock_timestamp() THEN UPDATE public.pk_battles SET phase=''connected'',status=''completed'',match_requested_by=NULL,match_requested_at=NULL WHERE id=_battle_id; PERFORM public.emit_battle_event(_battle_id,''battle_connected''); PERFORM public.clear_battle_jobs(_battle_id); b.phase:=''connected''; END IF;
IF b.phase=''connected'' AND EXISTS(SELECT 1 FROM public.pk_participants p JOIN public.live_rooms r ON r.id=p.room_id WHERE p.battle_id=_battle_id AND (r.status<>''live'' OR public.is_live_banned(p.user_id))) THEN UPDATE public.pk_battles SET phase=''ended'',status=CASE WHEN result IS NULL THEN ''cancelled'' ELSE ''completed'' END,finished_at=clock_timestamp() WHERE id=_battle_id; PERFORM public.emit_battle_event(_battle_id,''battle_ended''); END IF;');
  IF position('battle_connected' in d) = 0 THEN RAISE EXCEPTION 'finish_pk_battle anchor not found'; END IF;
  EXECUTE d;
END $$;

-- pk_host_action: invites connect; accept of a connect invite does not start a match;
-- new actions match_request, match_decline and disconnect.
DO $$
DECLARE d text;
BEGIN
  d := pg_get_functiondef('public.pk_host_action(uuid,text,uuid,uuid,uuid)'::regprocedure);
  -- accept: a 'connect' invitation becomes a side-by-side connection.
  d := replace(d,
    't:=clock_timestamp(); UPDATE public.pk_battles SET phase=''countdown'',accepted_at=t,',
    'IF b.link_mode=''connect'' THEN UPDATE public.pk_battles SET phase=''connected'',status=''active'',accepted_at=clock_timestamp() WHERE id=b.id; BEGIN PERFORM cron.unschedule(''pk-invite-''||b.id::text); EXCEPTION WHEN OTHERS THEN NULL; END; PERFORM public.emit_battle_event(b.id,''battle_connected''); RETURN jsonb_build_object(''battleId'',b.id,''phase'',''connected''); END IF;
t:=clock_timestamp(); UPDATE public.pk_battles SET phase=''countdown'',accepted_at=t,');
  -- new actions, handled before the invite/queue branch.
  d := replace(d,
    'IF _action NOT IN (''invite'',''queue_join'') THEN',
    'IF _action IN (''match_request'',''match_decline'',''disconnect'') THEN
  SELECT * INTO b FROM public.pk_battles WHERE id=_battle FOR UPDATE;
  IF b.id IS NULL OR NOT EXISTS(SELECT 1 FROM public.pk_participants WHERE battle_id=b.id AND user_id=_actor) THEN RAISE EXCEPTION ''Battle host required'' USING ERRCODE=''42501''; END IF;
  IF _action=''disconnect'' THEN
    IF b.phase=''invited'' AND b.created_by=_actor THEN
      UPDATE public.pk_battles SET phase=''expired'',status=''cancelled'',finished_at=clock_timestamp() WHERE id=b.id;
      PERFORM public.clear_battle_jobs(b.id); PERFORM public.emit_battle_event(b.id,''battle_expired'');
      RETURN jsonb_build_object(''battleId'',b.id,''phase'',''expired'');
    END IF;
    IF b.phase NOT IN (''connected'',''victory_lap'') THEN RAISE EXCEPTION ''Finish the match first'' USING ERRCODE=''22023''; END IF;
    UPDATE public.pk_battles SET phase=''ended'',status=CASE WHEN result IS NULL THEN ''cancelled'' ELSE ''completed'' END,finished_at=clock_timestamp() WHERE id=b.id;
    PERFORM public.clear_battle_jobs(b.id); PERFORM public.emit_battle_event(b.id,''battle_ended'');
    RETURN jsonb_build_object(''battleId'',b.id,''phase'',''ended'');
  END IF;
  IF b.phase<>''connected'' THEN RAISE EXCEPTION ''Not connected'' USING ERRCODE=''22023''; END IF;
  IF _action=''match_decline'' THEN
    -- Either host may withdraw or turn down the pending match request.
    UPDATE public.pk_battles SET match_requested_by=NULL,match_requested_at=NULL WHERE id=b.id;
    PERFORM public.emit_battle_event(b.id,''match_declined'');
    RETURN jsonb_build_object(''battleId'',b.id,''phase'',''connected'');
  END IF;
  IF EXISTS(SELECT 1 FROM public.pk_participants p JOIN public.live_rooms r ON r.id=p.room_id WHERE p.battle_id=b.id AND (r.status<>''live'' OR public.is_live_banned(p.user_id))) THEN RAISE EXCEPTION ''Hosts unavailable'' USING ERRCODE=''22023''; END IF;
  IF b.match_requested_by IS NULL OR b.match_requested_by=_actor OR b.match_requested_at<=clock_timestamp()-interval ''60 seconds'' THEN
    UPDATE public.pk_battles SET match_requested_by=_actor,match_requested_at=clock_timestamp() WHERE id=b.id;
    PERFORM public.emit_battle_event(b.id,''match_requested'');
    RETURN jsonb_build_object(''battleId'',b.id,''phase'',''connected'',''requested'',true);
  END IF;
  -- Both hosts agreed: start a fresh match row and close this connection row.
  SELECT * INTO settings FROM public.battle_settings WHERE singleton;
  t:=clock_timestamp();
  INSERT INTO public.pk_battles(created_by,status,phase,link_mode,accepted_at,starts_at,ends_at,victory_ends_at,battle_seconds,victory_seconds,booster_enabled)
  VALUES(b.match_requested_by,''active'',''countdown'',''connect'',t,t+interval ''3 seconds'',t+interval ''3 seconds''+make_interval(secs=>settings.battle_seconds),t+interval ''3 seconds''+make_interval(secs=>settings.battle_seconds+settings.victory_seconds),settings.battle_seconds,settings.victory_seconds,settings.booster_enabled)
  RETURNING id INTO new_id;
  INSERT INTO public.pk_participants(battle_id,room_id,user_id) SELECT new_id,room_id,user_id FROM public.pk_participants WHERE battle_id=b.id;
  UPDATE public.pk_battles SET phase=''ended'',status=CASE WHEN result IS NULL THEN ''cancelled'' ELSE ''completed'' END,finished_at=t,match_requested_by=NULL,match_requested_at=NULL WHERE id=b.id;
  SELECT * INTO b FROM public.pk_battles WHERE id=new_id;
  PERFORM public.schedule_battle_stage(b.id,''start'',b.starts_at); PERFORM public.schedule_battle_stage(b.id,''score-end'',b.ends_at); PERFORM public.schedule_battle_stage(b.id,''lap-end'',b.victory_ends_at);
  PERFORM public.emit_battle_event(b.id,''battle_accepted'');
  RETURN jsonb_build_object(''battleId'',b.id,''phase'',b.phase,''startsAt'',b.starts_at);
END IF;
IF _action NOT IN (''invite'',''queue_join'') THEN');
  -- invites from the host list connect first; random matches still play at once.
  d := replace(d,
    'INSERT INTO public.pk_battles(created_by,status,phase,invitation_expires_at,battle_seconds,victory_seconds,booster_enabled) VALUES(_actor,''pending'',''invited'',',
    'INSERT INTO public.pk_battles(created_by,status,phase,link_mode,invitation_expires_at,battle_seconds,victory_seconds,booster_enabled) VALUES(_actor,''pending'',''invited'',CASE WHEN _action=''invite'' THEN ''connect'' ELSE ''match'' END,');
  IF position('battle_connected' in d) = 0 OR position('match_request' in d) = 0 OR position('link_mode,invitation_expires_at' in d) = 0 THEN
    RAISE EXCEPTION 'pk_host_action anchors not found';
  END IF;
  EXECUTE d;
END $$;

-- Applied as migration "pk_connect_events": the new events are valid live_events rows.
ALTER TABLE public.live_events DROP CONSTRAINT IF EXISTS live_events_event_type_check;
ALTER TABLE public.live_events ADD CONSTRAINT live_events_event_type_check CHECK (event_type = ANY (ARRAY[
  'battle_invited','battle_accepted','battle_declined','battle_expired','battle_started','score_updated',
  'supporters_updated','victory_lap_started','battle_ended','gift_sent','user_joined','room_liked','room_shared',
  'battle_connected','match_requested','match_declined']));
