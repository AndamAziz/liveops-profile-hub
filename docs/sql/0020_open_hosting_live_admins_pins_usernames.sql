-- Kurd Tik 0020: everyone can go LIVE and PK, host-appointed LIVE admins (from followers) who
-- can mute, ban, hide comments, pin a comment for 10 seconds and approve mic requests, and a
-- unique username for every account.

-- 1. Every active, confirmed account may host. The admin identity rule is unchanged.
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT CASE WHEN _role = 'host' THEN EXISTS (
      SELECT 1 FROM auth.users u JOIN public.profiles p ON p.id = u.id
       WHERE u.id = _user_id AND p.closed_at IS NULL AND u.deleted_at IS NULL
         AND u.email_confirmed_at IS NOT NULL)
  ELSE EXISTS (
      SELECT 1 FROM public.user_roles r JOIN auth.users u ON u.id = r.user_id
        JOIN public.profiles p ON p.id = r.user_id
       WHERE r.user_id = _user_id AND r.role = _role AND p.closed_at IS NULL AND u.deleted_at IS NULL
         AND (_role <> 'admin' OR (lower(u.email) = 'andam@outlook.com' AND u.email_confirmed_at IS NOT NULL)))
  END;
$$;

-- 2. PK battles are open to every host, the platform owner included.
DO $$
DECLARE f regprocedure; d text; before text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'public.assert_pk_host(uuid,uuid)', 'public.pk_candidates(uuid)',
    'public.host_battle_inbox(uuid)', 'public.pk_host_action(uuid,text,uuid,uuid,uuid)'
  ]::regprocedure[] LOOP
    d := pg_get_functiondef(f); before := d;
    d := replace(d, ' OR public.has_role(_actor,''admin'')', '');
    d := replace(d, ' OR public.has_role(_actor, ''admin'')', '');
    d := replace(d, ' AND NOT public.has_role(r.host_id, ''admin'')', '');
    IF d <> before THEN EXECUTE d; END IF;
  END LOOP;
END $$;

-- 3. LIVE admins belong to a host and apply to every LIVE of that host.
CREATE TABLE IF NOT EXISTS public.host_moderators (
  host_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (host_id, user_id),
  CHECK (host_id <> user_id)
);
ALTER TABLE public.host_moderators ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.host_moderators FROM anon, authenticated;
CREATE INDEX IF NOT EXISTS host_moderators_user_idx ON public.host_moderators (user_id);

CREATE OR REPLACE FUNCTION public.can_moderate_room(_actor uuid, _room uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT public.has_role(_actor, 'admin')
      OR EXISTS (SELECT 1 FROM public.live_rooms WHERE id = _room AND host_id = _actor)
      OR (NOT public.is_live_banned(_actor) AND (
            EXISTS (SELECT 1 FROM public.room_moderators WHERE room_id = _room AND user_id = _actor)
         OR EXISTS (SELECT 1 FROM public.live_rooms r JOIN public.host_moderators m ON m.host_id = r.host_id
                     WHERE r.id = _room AND m.user_id = _actor)));
$$;

-- 4. Pinned comment, shown to everyone for 10 seconds.
ALTER TABLE public.live_rooms ADD COLUMN IF NOT EXISTS pinned jsonb;
ALTER TABLE public.live_rooms ADD COLUMN IF NOT EXISTS pinned_until timestamptz;

CREATE OR REPLACE FUNCTION public.room_control(_actor uuid, _room uuid, _action text, _target uuid DEFAULT NULL::uuid, _message uuid DEFAULT NULL::uuid, _minutes integer DEFAULT 10, _keywords text[] DEFAULT '{}'::text[], _enabled boolean DEFAULT true)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE host uuid; pin jsonb; BEGIN
IF NOT public.can_access_live_room(_actor,_room) THEN RAISE EXCEPTION 'Room access denied' USING ERRCODE='42501'; END IF;
SELECT host_id INTO host FROM public.live_rooms WHERE id=_room FOR UPDATE;
IF _action IN ('like','unlike') THEN IF _action='like' THEN INSERT INTO public.room_likes(room_id,user_id) VALUES(_room,_actor) ON CONFLICT DO NOTHING; ELSE DELETE FROM public.room_likes WHERE room_id=_room AND user_id=_actor; END IF; RETURN; END IF;
IF NOT public.can_moderate_room(_actor,_room) THEN RAISE EXCEPTION 'Room moderator required' USING ERRCODE='42501'; END IF;
IF _action IN ('moderator_add','moderator_remove','settings') AND _actor<>host AND NOT public.has_role(_actor,'admin') THEN RAISE EXCEPTION 'Host required' USING ERRCODE='42501'; END IF;
IF _action='settings' THEN
  IF cardinality(_keywords)>50 OR EXISTS(SELECT 1 FROM unnest(_keywords) w WHERE char_length(trim(w)) NOT BETWEEN 1 AND 40) THEN RAISE EXCEPTION 'Invalid filters' USING ERRCODE='22023'; END IF;
  UPDATE public.live_rooms SET comments_enabled=_enabled,keyword_filters=_keywords WHERE id=_room;
ELSIF _action='hide_message' THEN
  INSERT INTO public.chat_visibility(message_id,room_id,actor_id) SELECT id,room_id,_actor FROM public.chat_messages WHERE id=_message AND room_id=_room ON CONFLICT DO NOTHING;
  UPDATE public.live_rooms SET pinned=NULL, pinned_until=NULL WHERE id=_room AND pinned->>'id'=_message::text;
ELSIF _action='pin_message' THEN
  SELECT jsonb_build_object('id',c.id,'userId',c.user_id,'name',coalesce(nullif(p.display_name,''),p.username,''),
         'avatar',p.avatar_url,'level',p.level,'body',c.body,'by',_actor)
    INTO pin FROM public.chat_messages c JOIN public.profiles p ON p.id=c.user_id
   WHERE c.id=_message AND c.room_id=_room AND p.closed_at IS NULL
     AND NOT EXISTS(SELECT 1 FROM public.chat_visibility h WHERE h.message_id=c.id);
  IF pin IS NULL THEN RAISE EXCEPTION 'Message unavailable' USING ERRCODE='22023'; END IF;
  UPDATE public.live_rooms SET pinned=pin, pinned_until=clock_timestamp()+interval '10 seconds' WHERE id=_room;
ELSIF _action='unpin' THEN
  UPDATE public.live_rooms SET pinned=NULL, pinned_until=NULL WHERE id=_room;
ELSE
  IF _target IS NULL OR _target=host OR public.has_role(_target,'admin') THEN RAISE EXCEPTION 'Invalid moderation target' USING ERRCODE='42501'; END IF;
  IF _action='moderator_add' THEN
    IF NOT EXISTS(SELECT 1 FROM public.follows WHERE follower_id=_target AND followed_id=host) THEN RAISE EXCEPTION 'Follower required' USING ERRCODE='42501'; END IF;
    IF public.is_live_banned(_target) OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=_target AND closed_at IS NULL) THEN RAISE EXCEPTION 'Eligible member required' USING ERRCODE='42501'; END IF;
    IF (SELECT count(*) FROM public.host_moderators WHERE host_id=host) >= 20 THEN RAISE EXCEPTION 'Too many admins' USING ERRCODE='22023'; END IF;
    INSERT INTO public.host_moderators(host_id,user_id) VALUES(host,_target) ON CONFLICT DO NOTHING;
  ELSIF _action='moderator_remove' THEN
    DELETE FROM public.host_moderators WHERE host_id=host AND user_id=_target;
    DELETE FROM public.room_moderators WHERE room_id=_room AND user_id=_target;
  ELSIF _action IN ('mute','unmute','block','unblock') THEN
    IF _minutes NOT BETWEEN 1 AND 1440 THEN RAISE EXCEPTION 'Invalid duration' USING ERRCODE='22023'; END IF;
    IF _actor<>host AND NOT public.has_role(_actor,'admin') AND EXISTS(SELECT 1 FROM public.host_moderators WHERE host_id=host AND user_id=_target) THEN
      RAISE EXCEPTION 'Host required' USING ERRCODE='42501';
    END IF;
    INSERT INTO public.room_user_controls(room_id,user_id,actor_id) VALUES(_room,_target,_actor) ON CONFLICT DO NOTHING;
    UPDATE public.room_user_controls SET actor_id=_actor,
      muted_until=CASE WHEN _action='mute' THEN clock_timestamp()+make_interval(mins=>_minutes) WHEN _action='unmute' THEN NULL ELSE muted_until END,
      blocked=CASE WHEN _action='block' THEN true WHEN _action='unblock' THEN false ELSE blocked END
     WHERE room_id=_room AND user_id=_target;
    IF _action='block' THEN
      UPDATE public.live_viewer_sessions SET left_at=clock_timestamp() WHERE room_id=_room AND user_id=_target AND left_at IS NULL;
      UPDATE public.live_seats SET status='ended', updated_at=clock_timestamp() WHERE room_id=_room AND user_id=_target AND status IN ('requested','invited','active');
    END IF;
  ELSE RAISE EXCEPTION 'Invalid control' USING ERRCODE='22023'; END IF;
END IF;
INSERT INTO public.audit_logs(actor_id,action,entity_type,entity_id,metadata) VALUES(_actor,'room.'||_action,'live_rooms',_room,jsonb_build_object('target',_target,'message',_message));
PERFORM realtime.send('{}'::jsonb,'changed','room:'||_room::text,true);
END; $function$;

-- Host's admin list, for the admin management sheet.
CREATE OR REPLACE FUNCTION public.host_moderator_list(_actor uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('user_id',p.id,'name',coalesce(nullif(p.display_name,''),p.username,''),
           'username',p.username,'avatar_url',p.avatar_url,'level',p.level) ORDER BY m.created_at), '[]'::jsonb)
    FROM public.host_moderators m JOIN public.profiles p ON p.id=m.user_id
   WHERE m.host_id=_actor AND p.closed_at IS NULL;
$$;

-- 5. Mic requests can be approved by the host's LIVE admins too.
DO $$
DECLARE d text; before text;
BEGIN
  d := pg_get_functiondef('public.seat_action(uuid,text,uuid,uuid,text)'::regprocedure); before := d;
  d := replace(d, 'manager := r.host_id = _actor;', 'manager := r.host_id = _actor OR public.can_moderate_room(_actor, _room);');
  IF d = before THEN RAISE EXCEPTION 'seat_action manager rule not found'; END IF;
  EXECUTE d;
END $$;

-- 6. Room presentation carries the pinned comment while it is current.
CREATE OR REPLACE FUNCTION public.room_presentation(_actor uuid, _room uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$ DECLARE s jsonb; messages jsonb; roomdata jsonb; BEGIN
s:=public.live_snapshot(_actor,_room);
SELECT coalesce(jsonb_agg(to_jsonb(m) ORDER BY m.created_at),'[]') INTO messages FROM (SELECT c.id,c.user_id,p.display_name AS name,p.username,p.avatar_url,p.level,public.level_badge(p.level) AS badge_tier,c.body,c.created_at FROM public.chat_messages c JOIN public.profiles p ON p.id=c.user_id WHERE c.room_id=_room AND p.closed_at IS NULL AND NOT public.accounts_blocked(_actor,c.user_id) AND NOT EXISTS(SELECT 1 FROM public.chat_visibility h WHERE h.message_id=c.id) ORDER BY c.created_at DESC,c.id LIMIT 50)m;
SELECT jsonb_build_object('media_state',r.media_state,'test_only',r.test_only,'comments_enabled',r.comments_enabled,'category',r.category,'host_name',p.display_name,'host_username',p.username,'host_avatar',p.avatar_url,'can_moderate',public.can_moderate_room(_actor,_room),'is_host',r.host_id=_actor,'keyword_filters',CASE WHEN public.can_moderate_room(_actor,_room) THEN to_jsonb(r.keyword_filters) ELSE '[]'::jsonb END,
  'likes',greatest(r.like_count,(SELECT count(*) FROM public.room_likes WHERE room_id=_room)),
  'liked',EXISTS(SELECT 1 FROM public.room_likes WHERE room_id=_room AND user_id=_actor),
  'shares',r.share_count,'stage_layout',r.stage_layout,
  'pinned',CASE WHEN r.pinned_until > clock_timestamp() THEN r.pinned || jsonb_build_object('until', r.pinned_until) ELSE NULL END,
  'admins',(SELECT coalesce(jsonb_agg(m.user_id),'[]'::jsonb) FROM public.host_moderators m WHERE m.host_id=r.host_id))
  INTO roomdata FROM public.live_rooms r JOIN public.profiles p ON p.id=r.host_id WHERE r.id=_room;
RETURN s||jsonb_build_object('messages',messages,'presentation',roomdata); END; $function$;

-- 7. Unique usernames: every new account gets one (changeable later); never derived from email.
CREATE OR REPLACE FUNCTION public.generate_username(_seed text)
RETURNS text LANGUAGE plpgsql VOLATILE SET search_path TO 'public' AS $$
DECLARE base text; cand text; tries int := 0; BEGIN
  base := left(regexp_replace(lower(coalesce(_seed, '')), '[^a-z0-9_]', '', 'g'), 24);
  IF char_length(base) < 3 THEN base := 'kurdtik'; END IF;
  cand := base;
  WHILE cand = 'kurdtik' OR EXISTS (SELECT 1 FROM public.profiles WHERE lower(username) = cand) LOOP
    tries := tries + 1;
    cand := base || '_' || (1000 + floor(random() * 9000))::int::text;
    IF tries > 25 THEN cand := 'user_' || substr(md5(random()::text || clock_timestamp()::text), 1, 10); END IF;
  END LOOP;
  RETURN cand;
END $$;

CREATE OR REPLACE FUNCTION public.create_account_foundation()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE full_name text; uname text; BEGIN
  full_name := left(coalesce(nullif(trim(NEW.raw_user_meta_data->>'full_name'), ''), nullif(trim(NEW.raw_user_meta_data->>'name'), ''), ''), 80);
  BEGIN
    uname := public.generate_username(full_name);
    INSERT INTO public.profiles(id, username, display_name) VALUES (NEW.id, uname, coalesce(nullif(full_name, ''), uname));
  EXCEPTION WHEN unique_violation THEN
    INSERT INTO public.profiles(id) VALUES (NEW.id);
  END;
  INSERT INTO public.user_roles(user_id, role) VALUES (NEW.id, 'user');
  INSERT INTO public.wallets(user_id) VALUES (NEW.id);
  RETURN NEW;
END; $function$;

UPDATE public.profiles p SET username = public.generate_username(p.display_name)
 WHERE p.username IS NULL AND p.closed_at IS NULL;
UPDATE public.profiles SET display_name = username
 WHERE coalesce(display_name, '') = '' AND username IS NOT NULL AND closed_at IS NULL;

-- Account facts for the signed-in member's own settings page.
CREATE OR REPLACE FUNCTION public.own_account_info(_actor uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT jsonb_build_object('email', u.email, 'created_at', u.created_at,
    'provider', coalesce(u.raw_app_meta_data->>'provider', 'email'), 'last_sign_in_at', u.last_sign_in_at)
    FROM auth.users u WHERE u.id = _actor;
$$;

REVOKE ALL ON FUNCTION public.host_moderator_list(uuid), public.generate_username(text),
  public.own_account_info(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.host_moderator_list(uuid), public.generate_username(text),
  public.own_account_info(uuid) TO service_role;
