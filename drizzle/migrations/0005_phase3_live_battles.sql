CREATE EXTENSION IF NOT EXISTS pg_cron;
ALTER TABLE public.pk_battles ADD COLUMN winner_id uuid REFERENCES public.profiles(id), ADD COLUMN finished_at timestamptz, ADD COLUMN result text;
CREATE INDEX pk_battles_winner_idx ON public.pk_battles(winner_id);
CREATE INDEX pk_battles_status_end_idx ON public.pk_battles(status,ends_at);
ALTER TABLE public.live_viewer_sessions ADD COLUMN last_seen_at timestamptz NOT NULL DEFAULT now();
CREATE INDEX viewers_active_room_idx ON public.live_viewer_sessions(room_id,last_seen_at) WHERE left_at IS NULL;
CREATE INDEX moderation_target_time_idx ON public.moderation_actions(target_user_id,created_at DESC);
CREATE INDEX chat_user_time_idx ON public.chat_messages(user_id,created_at DESC);
CREATE FUNCTION public.is_live_banned(_user_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT coalesce((SELECT action='ban' AND (expires_at IS NULL OR expires_at>now()) FROM public.moderation_actions WHERE target_user_id=_user_id AND action IN ('ban','unban') ORDER BY created_at DESC,id DESC LIMIT 1),false); $$;
CREATE FUNCTION public.can_access_live_room(_user_id uuid,_room_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT NOT public.is_live_banned(_user_id) AND EXISTS(SELECT 1 FROM public.live_rooms WHERE id=_room_id AND (status='live' OR host_id=_user_id OR public.has_role(_user_id,'admin'))); $$;
REVOKE ALL ON FUNCTION public.is_live_banned(uuid),public.can_access_live_room(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.is_live_banned(uuid),public.can_access_live_room(uuid,uuid) TO authenticated,service_role;
CREATE FUNCTION public.live_topic_allowed(_topic text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT NOT public.is_live_banned((select auth.uid())) AND ((_topic='admin:live' AND public.has_role((select auth.uid()),'admin')) OR EXISTS(SELECT 1 FROM public.live_rooms r WHERE _topic='room:'||r.id::text AND public.can_access_live_room((select auth.uid()),r.id)) OR EXISTS(SELECT 1 FROM public.pk_participants p WHERE _topic='battle:'||p.battle_id::text AND public.can_access_live_room((select auth.uid()),p.room_id))); $$;
REVOKE ALL ON FUNCTION public.live_topic_allowed(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.live_topic_allowed(text) TO authenticated,service_role;
CREATE POLICY kurd_tik_live_broadcast_read ON realtime.messages FOR SELECT TO authenticated USING (public.live_topic_allowed((select realtime.topic())));
CREATE FUNCTION public.ring_live_changes() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ DECLARE entity record; room uuid; battle uuid; BEGIN
 FOR entity IN SELECT DISTINCT CASE WHEN TG_TABLE_NAME='live_rooms' THEN to_jsonb(n)->>'id' WHEN TG_TABLE_NAME IN ('chat_messages','live_viewer_sessions','pk_participants') THEN to_jsonb(n)->>'room_id' END AS room_id, CASE WHEN TG_TABLE_NAME='pk_battles' THEN to_jsonb(n)->>'id' WHEN TG_TABLE_NAME='pk_participants' THEN to_jsonb(n)->>'battle_id' END AS battle_id FROM new_rows n LOOP
 room:=entity.room_id::uuid; battle:=entity.battle_id::uuid;
 IF room IS NOT NULL THEN PERFORM realtime.send('{}'::jsonb,'changed','room:'||room::text,true); END IF;
 IF battle IS NOT NULL THEN PERFORM realtime.send('{}'::jsonb,'changed','battle:'||battle::text,true); END IF;
 END LOOP;
 IF TG_TABLE_NAME<>'chat_messages' THEN PERFORM realtime.send('{}'::jsonb,'changed','admin:live',true); END IF; RETURN NULL; END; $$;
REVOKE ALL ON FUNCTION public.ring_live_changes() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER live_rooms_ring_insert AFTER INSERT ON public.live_rooms REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION public.ring_live_changes();
CREATE TRIGGER live_rooms_ring_update AFTER UPDATE ON public.live_rooms REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION public.ring_live_changes();
CREATE TRIGGER chat_ring_insert AFTER INSERT ON public.chat_messages REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION public.ring_live_changes();
CREATE TRIGGER viewers_ring_insert AFTER INSERT ON public.live_viewer_sessions REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION public.ring_live_changes();
CREATE TRIGGER viewers_ring_update AFTER UPDATE ON public.live_viewer_sessions REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION public.ring_live_changes();
CREATE TRIGGER battles_ring_insert AFTER INSERT ON public.pk_battles REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION public.ring_live_changes();
CREATE TRIGGER battles_ring_update AFTER UPDATE ON public.pk_battles REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION public.ring_live_changes();
CREATE TRIGGER scores_ring_update AFTER UPDATE ON public.pk_participants REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION public.ring_live_changes();
CREATE FUNCTION public.finish_pk_battle(_battle_id uuid,_stop boolean DEFAULT false,_actor uuid DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE b public.pk_battles%ROWTYPE; winner uuid; top_score bigint; tied integer; BEGIN
 IF _stop AND (_actor IS NULL OR NOT public.has_role(_actor,'admin')) THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE='42501'; END IF;
 SELECT * INTO b FROM public.pk_battles WHERE id=_battle_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Battle not found' USING ERRCODE='22023'; END IF;
 IF b.status<>'active' THEN RETURN b.winner_id; END IF;
 IF NOT _stop AND clock_timestamp()<b.ends_at THEN RETURN NULL; END IF;
 IF _stop AND clock_timestamp()<b.ends_at THEN UPDATE public.pk_battles SET status='cancelled',finished_at=clock_timestamp(),result='stopped',winner_id=NULL WHERE id=_battle_id;
 ELSE SELECT max(score) INTO top_score FROM public.pk_participants WHERE battle_id=_battle_id; SELECT count(*) INTO tied FROM public.pk_participants WHERE battle_id=_battle_id AND score=top_score;
 IF tied=1 THEN SELECT user_id INTO winner FROM public.pk_participants WHERE battle_id=_battle_id AND score=top_score; END IF;
 UPDATE public.pk_battles SET status='completed',finished_at=clock_timestamp(),result=CASE WHEN tied=1 THEN 'winner' ELSE 'draw' END,winner_id=winner WHERE id=_battle_id; END IF;
 INSERT INTO public.audit_logs(actor_id,action,entity_type,entity_id,metadata) VALUES(_actor,CASE WHEN _stop THEN 'battle.stopped' ELSE 'battle.completed' END,'pk_battles',_battle_id,jsonb_build_object('winner_id',winner));
 BEGIN PERFORM cron.unschedule('pk-end-'||_battle_id::text); EXCEPTION WHEN OTHERS THEN NULL; END; RETURN winner; END; $$;
CREATE FUNCTION public.run_pk_deadline(_battle_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE deadline timestamptz; BEGIN
 SELECT ends_at INTO deadline FROM public.pk_battles WHERE id=_battle_id AND status='active';
 IF deadline IS NOT NULL THEN PERFORM pg_sleep(greatest(0,least(60,extract(epoch FROM deadline-clock_timestamp())))); PERFORM public.finish_pk_battle(_battle_id); END IF;
 BEGIN PERFORM cron.unschedule('pk-end-'||_battle_id::text); EXCEPTION WHEN OTHERS THEN NULL; END; END; $$;
CREATE FUNCTION public.create_pk_battle(_actor uuid,_room_a uuid,_room_b uuid,_duration integer DEFAULT 300) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE a public.live_rooms%ROWTYPE; b public.live_rooms%ROWTYPE; battle uuid; deadline timestamptz; BEGIN
 IF _duration IS NULL OR _duration NOT BETWEEN 60 AND 1800 OR _room_a=_room_b THEN RAISE EXCEPTION 'Invalid battle' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('pk-create',0)); SELECT * INTO a FROM public.live_rooms WHERE id=_room_a FOR SHARE; SELECT * INTO b FROM public.live_rooms WHERE id=_room_b FOR SHARE;
 IF a.id IS NULL OR b.id IS NULL OR a.status<>'live' OR b.status<>'live' OR a.host_id=b.host_id OR NOT public.has_role(a.host_id,'host') OR NOT public.has_role(b.host_id,'host') OR public.is_live_banned(a.host_id) OR public.is_live_banned(b.host_id) OR public.is_live_banned(_actor) THEN RAISE EXCEPTION 'Two active hosts required' USING ERRCODE='22023'; END IF;
 IF _actor<>a.host_id AND NOT public.has_role(_actor,'admin') THEN RAISE EXCEPTION 'Host or administrator required' USING ERRCODE='42501'; END IF;
 PERFORM public.finish_pk_battle(p.battle_id) FROM public.pk_participants p JOIN public.pk_battles k ON k.id=p.battle_id WHERE p.user_id IN (a.host_id,b.host_id) AND k.status='active' AND k.ends_at<=clock_timestamp();
 IF EXISTS(SELECT 1 FROM public.pk_participants p JOIN public.pk_battles k ON k.id=p.battle_id WHERE p.user_id IN (a.host_id,b.host_id) AND k.status='active') THEN RAISE EXCEPTION 'Host already in battle' USING ERRCODE='22023'; END IF;
 deadline:=clock_timestamp()+make_interval(secs=>_duration);
 INSERT INTO public.pk_battles(created_by,status,starts_at,ends_at) VALUES(_actor,'active',clock_timestamp(),deadline) RETURNING id INTO battle;
 INSERT INTO public.pk_participants(battle_id,room_id,user_id) VALUES(battle,_room_a,a.host_id),(battle,_room_b,b.host_id);
 PERFORM cron.schedule('pk-end-'||battle::text,to_char(deadline AT TIME ZONE 'UTC','MI HH24 DD MM')||' *',format('SELECT public.run_pk_deadline(%L::uuid)',battle));
 INSERT INTO public.audit_logs(actor_id,action,entity_type,entity_id) VALUES(_actor,'battle.created','pk_battles',battle); RETURN battle; END; $$;
REVOKE ALL ON FUNCTION public.finish_pk_battle(uuid,boolean,uuid),public.run_pk_deadline(uuid),public.create_pk_battle(uuid,uuid,uuid,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.finish_pk_battle(uuid,boolean,uuid),public.run_pk_deadline(uuid),public.create_pk_battle(uuid,uuid,uuid,integer) TO service_role;
CREATE FUNCTION public.moderate_live_user(_actor uuid,_target uuid,_action text,_reason text,_minutes integer DEFAULT 10) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE action_id uuid; BEGIN
 IF NOT public.has_role(_actor,'admin') OR _actor=_target THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE='42501'; END IF;
 IF _action NOT IN ('mute','ban','unban') OR char_length(trim(_reason)) NOT BETWEEN 1 AND 1000 OR _minutes NOT BETWEEN 1 AND 1440 THEN RAISE EXCEPTION 'Invalid moderation' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('live-user-'||_target::text,0));
 INSERT INTO public.moderation_actions(actor_id,target_user_id,action,reason,expires_at) VALUES(_actor,_target,_action,trim(_reason),CASE WHEN _action='mute' THEN clock_timestamp()+make_interval(mins=>_minutes) ELSE NULL END) RETURNING id INTO action_id;
 IF _action='ban' THEN UPDATE public.live_viewer_sessions SET left_at=clock_timestamp() WHERE user_id=_target AND left_at IS NULL; END IF;
 INSERT INTO public.audit_logs(actor_id,action,entity_type,entity_id,metadata) VALUES(_actor,'user.'||_action,'profiles',_target,jsonb_build_object('reason',trim(_reason)));
 PERFORM realtime.send('{}'::jsonb,'changed','admin:live',true); RETURN action_id; END; $$;
CREATE FUNCTION public.live_room_action(_actor uuid,_room uuid,_action text,_body text DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE entity uuid; host uuid; BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('live-user-'||_actor::text,0));
 IF NOT public.can_access_live_room(_actor,_room) THEN RAISE EXCEPTION 'Room access denied' USING ERRCODE='42501'; END IF;
 IF _action='leave' THEN UPDATE public.live_viewer_sessions SET left_at=clock_timestamp() WHERE room_id=_room AND user_id=_actor AND left_at IS NULL; RETURN _room; END IF;
 SELECT host_id INTO host FROM public.live_rooms WHERE id=_room AND status='live' FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Room not live' USING ERRCODE='22023'; END IF;
 IF _action IN ('join','heartbeat') THEN SELECT id INTO entity FROM public.live_viewer_sessions WHERE room_id=_room AND user_id=_actor AND left_at IS NULL ORDER BY joined_at DESC LIMIT 1;
 IF entity IS NULL THEN INSERT INTO public.live_viewer_sessions(room_id,user_id,last_seen_at) VALUES(_room,_actor,clock_timestamp()) RETURNING id INTO entity; ELSE UPDATE public.live_viewer_sessions SET last_seen_at=clock_timestamp() WHERE id=entity; END IF;
 ELSIF _action='chat' THEN
 IF _body IS NULL OR char_length(trim(_body)) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Invalid message' USING ERRCODE='22023'; END IF;
 IF EXISTS(SELECT 1 FROM public.moderation_actions WHERE target_user_id=_actor AND action='mute' AND (expires_at IS NULL OR expires_at>clock_timestamp())) THEN RAISE EXCEPTION 'User muted' USING ERRCODE='42501'; END IF;
 IF EXISTS(SELECT 1 FROM public.chat_messages WHERE user_id=_actor AND created_at>clock_timestamp()-interval '1 second') OR (SELECT count(*) FROM public.chat_messages WHERE user_id=_actor AND created_at>clock_timestamp()-interval '10 seconds')>=5 THEN RAISE EXCEPTION 'Chat rate limit' USING ERRCODE='P0001'; END IF;
 INSERT INTO public.chat_messages(room_id,user_id,body) VALUES(_room,_actor,trim(_body)) RETURNING id INTO entity;
 ELSE RAISE EXCEPTION 'Invalid action' USING ERRCODE='22023'; END IF; RETURN entity; END; $$;
CREATE FUNCTION public.create_live_room(_actor uuid,_title text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE room uuid; BEGIN
 IF NOT public.has_role(_actor,'host') OR public.is_live_banned(_actor) THEN RAISE EXCEPTION 'Host required' USING ERRCODE='42501'; END IF;
 IF char_length(trim(_title)) NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION 'Invalid title' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('live-user-'||_actor::text,0));
 IF EXISTS(SELECT 1 FROM public.live_rooms WHERE host_id=_actor AND status='live') THEN RAISE EXCEPTION 'Host already live' USING ERRCODE='22023'; END IF;
 INSERT INTO public.live_rooms(host_id,title,status,started_at) VALUES(_actor,trim(_title),'live',clock_timestamp()) RETURNING id INTO room; RETURN room; END; $$;
REVOKE ALL ON FUNCTION public.moderate_live_user(uuid,uuid,text,text,integer),public.live_room_action(uuid,uuid,text,text),public.create_live_room(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.moderate_live_user(uuid,uuid,text,text,integer),public.live_room_action(uuid,uuid,text,text),public.create_live_room(uuid,text) TO service_role;
CREATE FUNCTION public.live_snapshot(_actor uuid,_room uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE payload jsonb; battle uuid; BEGIN
 IF NOT public.can_access_live_room(_actor,_room) THEN RAISE EXCEPTION 'Room access denied' USING ERRCODE='42501'; END IF;
 SELECT p.battle_id INTO battle FROM public.pk_participants p JOIN public.pk_battles b ON b.id=p.battle_id WHERE p.room_id=_room ORDER BY b.created_at DESC LIMIT 1;
 IF battle IS NOT NULL THEN PERFORM public.finish_pk_battle(battle); END IF;
 SELECT jsonb_build_object('room',to_jsonb(r),'viewerCount',(SELECT count(DISTINCT user_id) FROM public.live_viewer_sessions WHERE room_id=_room AND left_at IS NULL AND last_seen_at>clock_timestamp()-interval '60 seconds' AND user_id<>r.host_id),'battle',(SELECT to_jsonb(b)||jsonb_build_object('participants',(SELECT jsonb_agg(to_jsonb(p)||jsonb_build_object('name',u.display_name,'level',u.level) ORDER BY p.user_id) FROM public.pk_participants p JOIN public.profiles u ON u.id=p.user_id WHERE p.battle_id=b.id)) FROM public.pk_battles b WHERE b.id=battle),'messages',coalesce((SELECT jsonb_agg(to_jsonb(m) ORDER BY m.created_at,m.id) FROM (SELECT c.id,c.body,c.created_at,c.user_id,u.display_name AS name,u.level FROM public.chat_messages c JOIN public.profiles u ON u.id=c.user_id WHERE c.room_id=_room ORDER BY c.created_at DESC,c.id DESC LIMIT 50) m),'[]'::jsonb)) INTO payload FROM public.live_rooms r WHERE r.id=_room; RETURN payload; END; $$;
REVOKE ALL ON FUNCTION public.live_snapshot(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.live_snapshot(uuid,uuid) TO service_role;
CREATE FUNCTION public.live_viewer_counts(_rooms uuid[]) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NOT public.has_role((select auth.uid()),'admin') THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_object_agg(r.id::text,(SELECT count(DISTINCT v.user_id) FROM public.live_viewer_sessions v WHERE v.room_id=r.id AND v.left_at IS NULL AND v.last_seen_at>now()-interval '60 seconds' AND v.user_id<>r.host_id)) FROM public.live_rooms r WHERE r.id=ANY(_rooms)),'{}'::jsonb); END; $$;
REVOKE ALL ON FUNCTION public.live_viewer_counts(uuid[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.live_viewer_counts(uuid[]) TO authenticated,service_role;