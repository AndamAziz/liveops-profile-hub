CREATE OR REPLACE FUNCTION public.ring_live_changes() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ DECLARE entity record; room uuid; battle uuid; related record; BEGIN
 FOR entity IN SELECT DISTINCT CASE WHEN TG_TABLE_NAME='live_rooms' THEN to_jsonb(n)->>'id' WHEN TG_TABLE_NAME IN ('chat_messages','live_viewer_sessions','pk_participants') THEN to_jsonb(n)->>'room_id' END AS room_id, CASE WHEN TG_TABLE_NAME='pk_battles' THEN to_jsonb(n)->>'id' WHEN TG_TABLE_NAME='pk_participants' THEN to_jsonb(n)->>'battle_id' END AS battle_id FROM new_rows n LOOP
 room:=entity.room_id::uuid; battle:=entity.battle_id::uuid;
 IF room IS NOT NULL THEN PERFORM realtime.send('{}'::jsonb,'changed','room:'||room::text,true); END IF;
 IF battle IS NOT NULL THEN PERFORM realtime.send('{}'::jsonb,'changed','battle:'||battle::text,true); END IF;
 END LOOP;
 IF TG_TABLE_NAME='pk_battles' THEN
 FOR related IN SELECT DISTINCT p.room_id FROM public.pk_participants p JOIN new_rows n ON p.battle_id=n.id LOOP PERFORM realtime.send('{}'::jsonb,'changed','room:'||related.room_id::text,true); END LOOP;
 END IF;
 IF TG_TABLE_NAME<>'chat_messages' THEN PERFORM realtime.send('{}'::jsonb,'changed','admin:live',true); END IF; RETURN NULL; END; $$;
CREATE TRIGGER participants_ring_insert AFTER INSERT ON public.pk_participants REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION public.ring_live_changes();