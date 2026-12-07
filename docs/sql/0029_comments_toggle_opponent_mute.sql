-- 0029: Applied as migration "comments_toggle_opponent_mute".
-- 1) room_control 'comments': the host OR a LIVE admin turns the chat on/off at once
--    (the full 'settings' action with keyword filters stays host-only).
-- 2) room_control 'opponent_mute': during a PK connection the host or a LIVE admin can mute the
--    other host's sound for everyone watching THIS room. Stored on the room and exposed in
--    room_presentation as opponent_muted; it resets when a new PK connection starts.
ALTER TABLE public.live_rooms ADD COLUMN IF NOT EXISTS opponent_muted boolean NOT NULL DEFAULT false;

DO $$
DECLARE d text;
BEGIN
  d := pg_get_functiondef('public.room_control'::regproc);
  IF position('''opponent_mute''' in d) = 0 THEN
    d := replace(d,
      'IF _action=''settings'' THEN',
      'IF _action=''comments'' THEN
  UPDATE public.live_rooms SET comments_enabled=_enabled WHERE id=_room;
ELSIF _action=''opponent_mute'' THEN
  UPDATE public.live_rooms SET opponent_muted=_enabled WHERE id=_room;
ELSIF _action=''settings'' THEN');
    IF position('''opponent_mute''' in d) = 0 THEN RAISE EXCEPTION 'room_control anchor not found'; END IF;
    EXECUTE d;
  END IF;

  d := pg_get_functiondef('public.room_presentation'::regproc);
  IF position('opponent_muted' in d) = 0 THEN
    d := replace(d,
      'jsonb_build_object(''media_state'',r.media_state,',
      'jsonb_build_object(''media_state'',r.media_state,''opponent_muted'',r.opponent_muted,');
    IF position('opponent_muted' in d) = 0 THEN RAISE EXCEPTION 'room_presentation anchor not found'; END IF;
    EXECUTE d;
  END IF;

  -- A fresh PK connection starts with the opponent audible.
  d := pg_get_functiondef('public.pk_host_action(uuid,text,uuid,uuid,uuid)'::regprocedure);
  IF position('opponent_muted' in d) = 0 THEN
    d := replace(d,
      'IF b.link_mode=''connect'' THEN UPDATE public.pk_battles SET phase=''connected'',status=''active'',accepted_at=clock_timestamp() WHERE id=b.id;',
      'IF b.link_mode=''connect'' THEN UPDATE public.pk_battles SET phase=''connected'',status=''active'',accepted_at=clock_timestamp() WHERE id=b.id; UPDATE public.live_rooms SET opponent_muted=false WHERE id IN (SELECT room_id FROM public.pk_participants WHERE battle_id=b.id);');
    IF position('opponent_muted' in d) = 0 THEN RAISE EXCEPTION 'pk_host_action anchor not found'; END IF;
    EXECUTE d;
  END IF;
END $$;
