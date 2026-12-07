-- PK opponent mute works both ways: when either host mutes the connection, neither room hears
-- the other host. Each room keeps its own switch (opponent_muted); muted_by_opponent reports the
-- other room's switch so both sides silence playback.

DO $$ DECLARE d text; a text := '''opponent_muted'',r.opponent_muted,'; BEGIN
  d := pg_get_functiondef('public.room_presentation'::regproc);
  IF position(a IN d) = 0 THEN RAISE EXCEPTION 'room_presentation anchor missing'; END IF;
  d := replace(d, a, a || '''muted_by_opponent'',EXISTS(SELECT 1 FROM public.pk_participants me
    JOIN public.pk_battles b ON b.id=me.battle_id AND b.phase NOT IN (''invited'',''declined'',''expired'',''ended'',''stopped'')
    JOIN public.pk_participants o ON o.battle_id=b.id AND o.room_id<>me.room_id
    JOIN public.live_rooms orm ON orm.id=o.room_id AND orm.opponent_muted
    WHERE me.room_id=r.id),');
  EXECUTE d;
END $$;

-- Tell the other room of the connection to refresh when a host flips the switch.
DO $$ DECLARE d text; a text := 'UPDATE public.live_rooms SET opponent_muted=_enabled WHERE id=_room;'; BEGIN
  d := pg_get_functiondef('public.room_control'::regproc);
  IF position(a IN d) = 0 THEN RAISE EXCEPTION 'room_control anchor missing'; END IF;
  d := replace(d, a, a || '
  PERFORM realtime.send(''{}''::jsonb,''changed'',''room:''||o.room_id::text,true)
     FROM public.pk_participants me
     JOIN public.pk_battles b ON b.id=me.battle_id AND b.phase NOT IN (''invited'',''declined'',''expired'',''ended'',''stopped'')
     JOIN public.pk_participants o ON o.battle_id=b.id AND o.room_id<>me.room_id
    WHERE me.room_id=_room;');
  EXECUTE d;
END $$;
