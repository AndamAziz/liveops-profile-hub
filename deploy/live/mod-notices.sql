-- LIVE moderation notices (migration room_mod_notices, 18 Dec 2026).
-- Reference copy of what was applied. Everyone in a LIVE sees, for 3 seconds,
-- who muted / blocked / took whom off the mic (and a quiet chat line).
-- Both functions are service-only; the server calls them after the action
-- itself succeeded, so a notice can never make an action fail.

ALTER TABLE public.live_events DROP CONSTRAINT IF EXISTS live_events_event_type_check;
ALTER TABLE public.live_events ADD CONSTRAINT live_events_event_type_check CHECK (event_type = ANY (ARRAY[
  'battle_invited','battle_accepted','battle_declined','battle_expired','battle_started','score_updated',
  'supporters_updated','victory_lap_started','battle_ended','gift_sent','user_joined','room_liked','room_shared',
  'battle_connected','match_requested','match_declined','level_up','dice_rolled','mod_action']));

CREATE OR REPLACE FUNCTION public.room_mod_notice(_actor uuid, _room uuid, _kind text, _target uuid DEFAULT NULL::uuid, _minutes integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE host uuid; staff boolean; body jsonb; ev bigint; BEGIN
  IF _kind NOT IN ('chat_mute','chat_unmute','block','unblock','seat_kick','mic_mute','mic_unmute','comment_hidden',
                   'admin_add','admin_remove','comments_off','comments_on','app_ban','app_unban','app_mute') THEN
    RAISE EXCEPTION 'Invalid notice' USING ERRCODE = '22023';
  END IF;
  SELECT host_id INTO host FROM public.live_rooms WHERE id = _room AND status = 'live';
  IF NOT FOUND THEN RETURN NULL; END IF;
  -- App admins acting where they are not host/moderator show as "Kurd Tik admin" (no name).
  staff := _kind LIKE 'app\_%' OR (_actor <> host AND public.has_role(_actor, 'admin')
    AND NOT EXISTS (SELECT 1 FROM public.host_moderators WHERE host_id = host AND user_id = _actor)
    AND NOT EXISTS (SELECT 1 FROM public.room_moderators WHERE room_id = _room AND user_id = _actor));
  body := jsonb_build_object('kind', _kind, 'staff', staff, 'minutes', _minutes, 'host', _actor = host AND NOT staff);
  IF NOT staff THEN
    body := body || (SELECT jsonb_build_object('actorId', p.id, 'actorName', coalesce(nullif(p.display_name,''), p.username, ''), 'actorAvatar', p.avatar_url)
                       FROM public.profiles p WHERE p.id = _actor);
  END IF;
  IF _target IS NOT NULL THEN
    body := body || coalesce((SELECT jsonb_build_object('targetId', p.id, 'targetName', coalesce(nullif(p.display_name,''), p.username, ''), 'targetAvatar', p.avatar_url)
                       FROM public.profiles p WHERE p.id = _target), '{}'::jsonb);
  END IF;
  INSERT INTO public.live_events(room_id, event_type, payload) VALUES (_room, 'mod_action', body) RETURNING id INTO ev;
  body := body || jsonb_build_object('liveEventId', ev, 'createdAt', clock_timestamp(), 'serverTime', clock_timestamp());
  PERFORM realtime.send(body, 'mod_action', 'room:' || _room::text, true);
  RETURN body;
END $function$;

CREATE OR REPLACE FUNCTION public.app_mod_notice(_actor uuid, _target uuid, _kind text, _minutes integer DEFAULT NULL::integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE r uuid; n integer := 0; BEGIN
  IF NOT public.has_role(_actor, 'admin') THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE = '42501'; END IF;
  IF _kind NOT IN ('app_ban','app_unban','app_mute') THEN RAISE EXCEPTION 'Invalid notice' USING ERRCODE = '22023'; END IF;
  FOR r IN
    SELECT DISTINCT x.room_id FROM (
      SELECT s.room_id FROM public.live_viewer_sessions s WHERE s.user_id = _target AND (s.left_at IS NULL OR s.left_at > clock_timestamp() - interval '30 seconds')
      UNION SELECT t.room_id FROM public.live_seats t WHERE t.user_id = _target AND t.status = 'active'
      UNION SELECT l.id FROM public.live_rooms l WHERE l.host_id = _target AND l.status = 'live'
    ) x JOIN public.live_rooms lr ON lr.id = x.room_id AND lr.status = 'live'
  LOOP
    PERFORM public.room_mod_notice(_actor, r, _kind, _target, _minutes);
    n := n + 1;
  END LOOP;
  RETURN n;
END $function$;

REVOKE ALL ON FUNCTION public.room_mod_notice(uuid, uuid, text, uuid, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.app_mod_notice(uuid, uuid, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.room_mod_notice(uuid, uuid, text, uuid, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.app_mod_notice(uuid, uuid, text, integer) TO service_role;
