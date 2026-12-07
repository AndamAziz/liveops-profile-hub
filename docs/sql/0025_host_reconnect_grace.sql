-- 0025: a host who drops off the media server is given time to reconnect.
-- Applied as migration "host_reconnect_grace".
-- Before: LiveKit's participant_left for the host ended the LIVE at once, so any reconnect
-- (the stage switching to the PK view, a phone briefly losing signal) ended both PK rooms.
-- Now participant_left only marks host_left_at and starts a 10-second check job. The LIVE ends
-- when the host has been away from media for 20 s AND their page heartbeat is older than 45 s,
-- or after 10 minutes without media. A host rejoin clears the mark. room_finished still ends
-- the room immediately.
ALTER TABLE public.live_rooms ADD COLUMN IF NOT EXISTS host_left_at timestamptz;

CREATE OR REPLACE FUNCTION public.check_host_gone(_room uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r public.live_rooms;
BEGIN
  SELECT * INTO r FROM public.live_rooms WHERE id = _room FOR UPDATE;
  IF r.id IS NULL OR r.status <> 'live' OR r.host_left_at IS NULL THEN
    BEGIN PERFORM cron.unschedule('host-gone-' || _room::text); EXCEPTION WHEN OTHERS THEN NULL; END;
    RETURN;
  END IF;
  IF r.host_left_at > clock_timestamp() - interval '20 seconds' THEN RETURN; END IF;
  IF r.host_left_at > clock_timestamp() - interval '10 minutes' AND EXISTS (
       SELECT 1 FROM public.live_viewer_sessions s
        WHERE s.room_id = _room AND s.user_id = r.host_id AND s.left_at IS NULL
          AND s.last_seen_at > clock_timestamp() - interval '45 seconds') THEN
    RETURN;
  END IF;
  BEGIN PERFORM cron.unschedule('host-gone-' || _room::text); EXCEPTION WHEN OTHERS THEN NULL; END;
  PERFORM public.end_community_room(r.host_id, r.id);
END $$;
REVOKE ALL ON FUNCTION public.check_host_gone(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_host_gone(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.record_media_event(_event_id text, _room_name text, _sid text, _event text, _time bigint, _identity text DEFAULT NULL::text, _video boolean DEFAULT false)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$ DECLARE r public.live_rooms; inserted text; BEGIN
SELECT * INTO r FROM public.live_rooms WHERE media_room=_room_name FOR UPDATE;
IF r.id IS NULL THEN RAISE EXCEPTION 'Unknown media room' USING ERRCODE='22023'; END IF;
INSERT INTO public.media_webhook_events(event_id,room_id,event_type,event_time) VALUES(_event_id,r.id,_event,_time) ON CONFLICT DO NOTHING RETURNING event_id INTO inserted;
IF inserted IS NULL OR _time<r.media_event_at OR r.status IN ('ended','blocked') THEN RETURN; END IF;
IF r.media_session IS NOT NULL AND r.media_session<>_sid THEN RETURN; END IF;
UPDATE public.live_rooms SET media_session=_sid,media_event_at=_time WHERE id=r.id;
IF _identity=r.host_id::text AND _event IN ('participant_joined','track_published') THEN
  UPDATE public.live_rooms SET host_left_at=NULL WHERE id=r.id;
END IF;
IF _event='track_published' AND _identity=r.host_id::text AND _video AND NOT public.is_live_banned(r.host_id) THEN
  UPDATE public.live_rooms SET media_state='live' WHERE id=r.id;
ELSIF _event='room_started' THEN
  UPDATE public.live_rooms SET media_state='connecting' WHERE id=r.id AND media_state<>'live';
ELSIF _event='room_finished' THEN
  PERFORM public.end_community_room(r.host_id,r.id);
ELSIF _event='participant_left' AND _identity=r.host_id::text THEN
  UPDATE public.live_rooms SET host_left_at=clock_timestamp() WHERE id=r.id;
  PERFORM cron.schedule('host-gone-'||r.id::text,'10 seconds',format('SELECT public.check_host_gone(%L::uuid)',r.id));
END IF; END; $function$;
