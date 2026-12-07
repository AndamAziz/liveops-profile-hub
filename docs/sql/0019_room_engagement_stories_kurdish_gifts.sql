-- Room engagement (tap likes, shares, entrances, stage layout), 24-hour stories and the
-- Kurdish heritage gift catalog. Applied to project dotovfwpbwjtddbokjua as
-- "room_engagement_stories_kurdish_gifts".

-- ---------- Room engagement ----------
ALTER TABLE public.live_rooms
  ADD COLUMN IF NOT EXISTS like_count bigint NOT NULL DEFAULT 0 CHECK (like_count >= 0),
  ADD COLUMN IF NOT EXISTS share_count bigint NOT NULL DEFAULT 0 CHECK (share_count >= 0),
  ADD COLUMN IF NOT EXISTS stage_layout text NOT NULL DEFAULT 'panel' CHECK (stage_layout IN ('panel','grid'));

ALTER TABLE public.room_likes
  ADD COLUMN IF NOT EXISTS taps bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_tap_at timestamptz;

ALTER TABLE public.live_events DROP CONSTRAINT IF EXISTS live_events_event_type_check;
ALTER TABLE public.live_events ADD CONSTRAINT live_events_event_type_check CHECK (event_type IN (
  'battle_invited','battle_accepted','battle_declined','battle_expired','battle_started','score_updated',
  'supporters_updated','victory_lap_started','battle_ended','gift_sent',
  'user_joined','room_liked','room_shared'));
CREATE INDEX IF NOT EXISTS live_events_room_type_idx ON public.live_events (room_id, event_type, created_at DESC);

-- Public presentation of a member inside room events: never email, balance or roles.
CREATE OR REPLACE FUNCTION public.room_event_member(_user uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object('userId', p.id, 'name', coalesce(nullif(p.display_name,''), p.username, ''),
    'avatar', p.avatar_url, 'level', p.level, 'badgeTier', public.level_badge(p.level))
  FROM public.profiles p WHERE p.id = _user;
$$;

/**
 * Tap likes (batched by the client, at most 30 per call and one call per 0.8 s per member),
 * shares, and the host's stage layout. First like and each share become chat lines.
 */
CREATE OR REPLACE FUNCTION public.room_engage(_actor uuid, _room uuid, _kind text, _count integer DEFAULT 1, _layout text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.live_rooms%ROWTYPE; prev public.room_likes%ROWTYPE; n integer; first_like boolean; BEGIN
  IF NOT public.can_access_live_room(_actor, _room) THEN RAISE EXCEPTION 'Room access denied' USING ERRCODE = '42501'; END IF;
  SELECT * INTO r FROM public.live_rooms WHERE id = _room AND status = 'live';
  IF NOT FOUND THEN RAISE EXCEPTION 'Room not live' USING ERRCODE = '22023'; END IF;
  IF _kind = 'tap' THEN
    n := least(greatest(coalesce(_count, 1), 1), 30);
    SELECT * INTO prev FROM public.room_likes WHERE room_id = _room AND user_id = _actor FOR UPDATE;
    first_like := NOT FOUND;
    IF NOT first_like AND prev.last_tap_at > clock_timestamp() - interval '800 milliseconds' THEN
      RETURN jsonb_build_object('likes', r.like_count, 'accepted', 0);
    END IF;
    INSERT INTO public.room_likes(room_id, user_id, taps, last_tap_at) VALUES (_room, _actor, n, clock_timestamp())
    ON CONFLICT (room_id, user_id) DO UPDATE SET taps = public.room_likes.taps + n, last_tap_at = clock_timestamp();
    UPDATE public.live_rooms SET like_count = like_count + n WHERE id = _room RETURNING like_count INTO r.like_count;
    IF first_like THEN
      INSERT INTO public.live_events(room_id, event_type, payload) VALUES (_room, 'room_liked', public.room_event_member(_actor));
    END IF;
    RETURN jsonb_build_object('likes', r.like_count, 'accepted', n);
  ELSIF _kind = 'share' THEN
    UPDATE public.live_rooms SET share_count = share_count + 1 WHERE id = _room RETURNING share_count INTO r.share_count;
    IF NOT EXISTS (SELECT 1 FROM public.live_events WHERE room_id = _room AND event_type = 'room_shared'
        AND payload->>'userId' = _actor::text AND created_at > clock_timestamp() - interval '10 minutes') THEN
      INSERT INTO public.live_events(room_id, event_type, payload) VALUES (_room, 'room_shared', public.room_event_member(_actor));
      PERFORM realtime.send('{}'::jsonb, 'changed', 'room:' || _room::text, true);
    END IF;
    RETURN jsonb_build_object('shares', r.share_count);
  ELSIF _kind = 'layout' THEN
    IF r.host_id <> _actor THEN RAISE EXCEPTION 'Host required' USING ERRCODE = '42501'; END IF;
    IF _layout NOT IN ('panel','grid') THEN RAISE EXCEPTION 'Invalid layout' USING ERRCODE = '22023'; END IF;
    UPDATE public.live_rooms SET stage_layout = _layout WHERE id = _room;
    PERFORM realtime.send('{}'::jsonb, 'changed', 'room:' || _room::text, true);
    RETURN jsonb_build_object('layout', _layout);
  END IF;
  RAISE EXCEPTION 'Invalid action' USING ERRCODE = '22023';
END; $$;

-- Join now announces the member (once a minute at most) so rooms can show "joined" lines
-- and level-based entrance effects.
CREATE OR REPLACE FUNCTION public.live_room_action(_actor uuid, _room uuid, _action text, _body text DEFAULT NULL::text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$ DECLARE entity uuid; host uuid; BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('live-user-'||_actor::text,0));
 IF NOT public.can_access_live_room(_actor,_room) THEN RAISE EXCEPTION 'Room access denied' USING ERRCODE='42501'; END IF;
 IF _action='leave' THEN UPDATE public.live_viewer_sessions SET left_at=clock_timestamp() WHERE room_id=_room AND user_id=_actor AND left_at IS NULL; RETURN _room; END IF;
 SELECT host_id INTO host FROM public.live_rooms WHERE id=_room AND status='live' FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Room not live' USING ERRCODE='22023'; END IF;
 IF _action IN ('join','heartbeat') THEN SELECT id INTO entity FROM public.live_viewer_sessions WHERE room_id=_room AND user_id=_actor AND left_at IS NULL ORDER BY joined_at DESC LIMIT 1;
 IF entity IS NULL THEN INSERT INTO public.live_viewer_sessions(room_id,user_id,last_seen_at) VALUES(_room,_actor,clock_timestamp()) RETURNING id INTO entity;
   IF _actor<>host AND NOT EXISTS(SELECT 1 FROM public.live_events WHERE room_id=_room AND event_type='user_joined' AND payload->>'userId'=_actor::text AND created_at>clock_timestamp()-interval '60 seconds') THEN
     INSERT INTO public.live_events(room_id,event_type,payload) VALUES(_room,'user_joined',public.room_event_member(_actor));
     PERFORM realtime.send('{}'::jsonb,'changed','room:'||_room::text,true);
   END IF;
 ELSE UPDATE public.live_viewer_sessions SET last_seen_at=clock_timestamp() WHERE id=entity; END IF;
 ELSIF _action='chat' THEN
 IF _body IS NULL OR char_length(trim(_body)) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Invalid message' USING ERRCODE='22023'; END IF;
 IF EXISTS(SELECT 1 FROM public.moderation_actions WHERE target_user_id=_actor AND action='mute' AND (expires_at IS NULL OR expires_at>clock_timestamp())) THEN RAISE EXCEPTION 'User muted' USING ERRCODE='42501'; END IF;
 IF EXISTS(SELECT 1 FROM public.chat_messages WHERE user_id=_actor AND created_at>clock_timestamp()-interval '1 second') OR (SELECT count(*) FROM public.chat_messages WHERE user_id=_actor AND created_at>clock_timestamp()-interval '10 seconds')>=5 THEN RAISE EXCEPTION 'Chat rate limit' USING ERRCODE='P0001'; END IF;
 INSERT INTO public.chat_messages(room_id,user_id,body) VALUES(_room,_actor,trim(_body)) RETURNING id INTO entity;
 ELSE RAISE EXCEPTION 'Invalid action' USING ERRCODE='22023'; END IF; RETURN entity; END; $function$;

CREATE OR REPLACE FUNCTION public.room_presentation(_actor uuid, _room uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$ DECLARE s jsonb; messages jsonb; roomdata jsonb; BEGIN
s:=public.live_snapshot(_actor,_room);
SELECT coalesce(jsonb_agg(to_jsonb(m) ORDER BY m.created_at),'[]') INTO messages FROM (SELECT c.id,c.user_id,p.display_name AS name,p.username,p.avatar_url,p.level,public.level_badge(p.level) AS badge_tier,c.body,c.created_at FROM public.chat_messages c JOIN public.profiles p ON p.id=c.user_id WHERE c.room_id=_room AND p.closed_at IS NULL AND NOT public.accounts_blocked(_actor,c.user_id) AND NOT EXISTS(SELECT 1 FROM public.chat_visibility h WHERE h.message_id=c.id) ORDER BY c.created_at DESC,c.id LIMIT 50)m;
SELECT jsonb_build_object('media_state',r.media_state,'test_only',r.test_only,'comments_enabled',r.comments_enabled,'category',r.category,'host_name',p.display_name,'host_username',p.username,'host_avatar',p.avatar_url,'can_moderate',public.can_moderate_room(_actor,_room),'is_host',r.host_id=_actor,'keyword_filters',CASE WHEN public.can_moderate_room(_actor,_room) THEN to_jsonb(r.keyword_filters) ELSE '[]'::jsonb END,
  'likes',greatest(r.like_count,(SELECT count(*) FROM public.room_likes WHERE room_id=_room)),
  'liked',EXISTS(SELECT 1 FROM public.room_likes WHERE room_id=_room AND user_id=_actor),
  'shares',r.share_count,'stage_layout',r.stage_layout) INTO roomdata FROM public.live_rooms r JOIN public.profiles p ON p.id=r.host_id WHERE r.id=_room;
RETURN s||jsonb_build_object('messages',messages,'presentation',roomdata); END; $function$;

-- ---------- Stories (24 hours) ----------
CREATE TABLE IF NOT EXISTS public.stories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  media_path text NOT NULL CHECK (char_length(media_path) BETWEEN 10 AND 300),
  media_type text NOT NULL CHECK (media_type IN ('image','video')),
  caption text NOT NULL DEFAULT '' CHECK (char_length(caption) <= 150),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '24 hours',
  deleted_at timestamptz,
  purged_at timestamptz
);
CREATE INDEX IF NOT EXISTS stories_active_idx ON public.stories (user_id, created_at) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS stories_expiry_idx ON public.stories (expires_at) WHERE purged_at IS NULL;
CREATE TABLE IF NOT EXISTS public.story_views (
  story_id uuid NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
  viewer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  viewed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (story_id, viewer_id)
);
ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_views ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.stories, public.story_views FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.story_action(_actor uuid, _action text, _story uuid DEFAULT NULL, _path text DEFAULT NULL, _type text DEFAULT NULL, _caption text DEFAULT '')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.stories%ROWTYPE; new_id uuid; BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = _actor AND closed_at IS NULL) THEN
    RAISE EXCEPTION 'Active account required' USING ERRCODE = '42501'; END IF;
  IF _action = 'create' THEN
    IF public.is_live_banned(_actor) THEN RAISE EXCEPTION 'Account restricted' USING ERRCODE = '42501'; END IF;
    IF _path IS NULL OR _path !~ ('^' || _actor::text || '/stories/[A-Za-z0-9._-]{8,120}$') OR _type NOT IN ('image','video') THEN
      RAISE EXCEPTION 'Invalid story' USING ERRCODE = '22023'; END IF;
    IF (SELECT count(*) FROM public.stories WHERE user_id = _actor AND deleted_at IS NULL AND expires_at > now()) >= 30
       OR (SELECT count(*) FROM public.stories WHERE user_id = _actor AND created_at > now() - interval '1 minute') >= 5 THEN
      RAISE EXCEPTION 'Story limit reached' USING ERRCODE = 'P0001'; END IF;
    INSERT INTO public.stories(user_id, media_path, media_type, caption)
    VALUES (_actor, _path, _type, left(trim(coalesce(_caption,'')), 150)) RETURNING id INTO new_id;
    RETURN jsonb_build_object('id', new_id);
  END IF;
  SELECT * INTO s FROM public.stories WHERE id = _story;
  IF NOT FOUND OR s.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'Story not found' USING ERRCODE = '22023'; END IF;
  IF _action = 'view' THEN
    IF s.expires_at <= now() OR public.accounts_blocked(_actor, s.user_id) THEN RETURN jsonb_build_object('ok', false); END IF;
    IF s.user_id <> _actor THEN INSERT INTO public.story_views(story_id, viewer_id) VALUES (s.id, _actor) ON CONFLICT DO NOTHING; END IF;
    RETURN jsonb_build_object('ok', true);
  ELSIF _action = 'delete' THEN
    IF s.user_id <> _actor AND NOT public.has_role(_actor, 'admin') THEN RAISE EXCEPTION 'Owner required' USING ERRCODE = '42501'; END IF;
    UPDATE public.stories SET deleted_at = now() WHERE id = s.id;
    RETURN jsonb_build_object('ok', true, 'path', s.media_path);
  ELSIF _action = 'viewers' THEN
    IF s.user_id <> _actor THEN RAISE EXCEPTION 'Owner required' USING ERRCODE = '42501'; END IF;
    RETURN jsonb_build_object('viewers', coalesce((SELECT jsonb_agg(jsonb_build_object('user_id', p.id, 'name', p.display_name,
      'username', p.username, 'avatar_url', p.avatar_url, 'level', p.level, 'viewed_at', v.viewed_at) ORDER BY v.viewed_at DESC)
      FROM public.story_views v JOIN public.profiles p ON p.id = v.viewer_id WHERE v.story_id = s.id AND p.closed_at IS NULL), '[]'::jsonb));
  END IF;
  RAISE EXCEPTION 'Invalid action' USING ERRCODE = '22023';
END; $$;

/** Members with live stories: me first, then people I follow (unseen first), then everyone else. */
CREATE OR REPLACE FUNCTION public.story_feed(_actor uuid, _target uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH active AS (
    SELECT s.* FROM public.stories s JOIN public.profiles p ON p.id = s.user_id
    WHERE s.deleted_at IS NULL AND s.expires_at > now() AND p.closed_at IS NULL
      AND (_target IS NULL OR s.user_id = _target)
      AND NOT public.accounts_blocked(_actor, s.user_id)
  ), grouped AS (
    SELECT a.user_id,
      jsonb_agg(jsonb_build_object('id', a.id, 'media_path', a.media_path, 'media_type', a.media_type, 'caption', a.caption,
        'created_at', a.created_at, 'expires_at', a.expires_at,
        'viewed', a.user_id = _actor OR EXISTS (SELECT 1 FROM public.story_views v WHERE v.story_id = a.id AND v.viewer_id = _actor),
        'views', CASE WHEN a.user_id = _actor THEN (SELECT count(*) FROM public.story_views v WHERE v.story_id = a.id) END)
        ORDER BY a.created_at) AS items,
      bool_and(a.user_id = _actor OR EXISTS (SELECT 1 FROM public.story_views v WHERE v.story_id = a.id AND v.viewer_id = _actor)) AS seen,
      max(a.created_at) AS latest
    FROM active a GROUP BY a.user_id
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object('user_id', g.user_id, 'name', p.display_name, 'username', p.username,
    'avatar_url', p.avatar_url, 'level', p.level, 'seen', g.seen, 'stories', g.items,
    'live_room', (SELECT r.id FROM public.live_rooms r WHERE r.host_id = g.user_id AND r.status = 'live' AND NOT r.test_only LIMIT 1))
    ORDER BY (g.user_id = _actor) DESC,
      (EXISTS (SELECT 1 FROM public.follows f WHERE f.follower_id = _actor AND f.followed_id = g.user_id)) DESC,
      g.seen, g.latest DESC), '[]'::jsonb)
  FROM (SELECT * FROM grouped ORDER BY (user_id = _actor) DESC, seen, latest DESC LIMIT 60) g
  JOIN public.profiles p ON p.id = g.user_id;
$$;

/** Expired or deleted stories whose files still need removing; marks them purged. */
CREATE OR REPLACE FUNCTION public.story_sweep(_limit integer DEFAULT 50) RETURNS text[]
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  WITH due AS (
    SELECT id FROM public.stories WHERE purged_at IS NULL AND (expires_at <= now() OR deleted_at IS NOT NULL)
    ORDER BY expires_at LIMIT least(greatest(_limit, 1), 200) FOR UPDATE SKIP LOCKED
  ), done AS (
    UPDATE public.stories s SET purged_at = now(), deleted_at = coalesce(s.deleted_at, now())
    FROM due WHERE s.id = due.id RETURNING s.media_path
  )
  SELECT coalesce(array_agg(media_path), '{}') FROM done;
$$;

-- ---------- Kurdish heritage gifts ----------
ALTER TABLE public.gifts DROP CONSTRAINT IF EXISTS gifts_art_key_check;
ALTER TABLE public.gifts ADD CONSTRAINT gifts_art_key_check CHECK (art_key IN (
  'gift','rose','daf','fire','pomegranate','eagle','dress','dance','sun_flag','castle',
  'nergiz','tea','kew','waterfall','halgurd','lalish','peshmerga','klaw','tembur','newroz'));

INSERT INTO public.gifts(name, coin_cost, art_key, rarity, animation_type, animation_duration_ms, animation_priority, active)
SELECT v.name, v.cost, v.art, v.rarity, v.anim, v.ms, v.prio, true FROM (VALUES
  ('Nêrgiz', 1, 'nergiz', 'common', 'small', 1500, 1),
  ('Kurdish Tea', 5, 'tea', 'common', 'small', 1500, 1),
  ('Rose', 10, 'rose', 'common', 'small', 1500, 1),
  ('Pomegranate', 20, 'pomegranate', 'common', 'small', 1500, 2),
  ('Kew', 49, 'kew', 'rare', 'small', 2000, 2),
  ('Klaw', 79, 'klaw', 'rare', 'small', 2000, 3),
  ('Daf', 99, 'daf', 'rare', 'medium', 3000, 4),
  ('Tembûr', 149, 'tembur', 'rare', 'medium', 3000, 4),
  ('Kurdish Dress', 199, 'dress', 'epic', 'medium', 3000, 5),
  ('Govend', 299, 'dance', 'epic', 'medium', 3500, 5),
  ('Newroz Fire', 499, 'newroz', 'epic', 'fullscreen', 4500, 6),
  ('Gelî Elî Beg', 799, 'waterfall', 'epic', 'fullscreen', 4500, 6),
  ('Halgurd', 999, 'halgurd', 'epic', 'fullscreen', 5000, 7),
  ('Erbil Citadel', 1999, 'castle', 'legendary', 'fullscreen', 6000, 8),
  ('Lalish', 2999, 'lalish', 'legendary', 'fullscreen', 6000, 8),
  ('Eagle of Kurdistan', 4999, 'eagle', 'legendary', 'fullscreen', 6000, 9),
  ('Peshmerga', 9999, 'peshmerga', 'legendary', 'fullscreen', 7000, 10),
  ('Kurdistan Sun', 19999, 'sun_flag', 'legendary', 'fullscreen', 8000, 10)
) AS v(name, cost, art, rarity, anim, ms, prio)
WHERE NOT EXISTS (SELECT 1 FROM public.gifts g WHERE g.name = v.name);

REVOKE ALL ON FUNCTION public.room_event_member(uuid), public.room_engage(uuid,uuid,text,integer,text),
  public.story_action(uuid,text,uuid,text,text,text), public.story_feed(uuid,uuid), public.story_sweep(integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.room_event_member(uuid), public.room_engage(uuid,uuid,text,integer,text),
  public.story_action(uuid,text,uuid,text,text,text), public.story_feed(uuid,uuid), public.story_sweep(integer)
  TO service_role;
