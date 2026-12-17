-- Sounds (migration sounds_music): every post's own sound, songs the owner adds in Admin -> Music,
-- and songs people add from their phone. A post keeps its sound baked into its video file (the
-- server mixes it with ffmpeg); this table only says which sound a post used, so anyone can open
-- the sound page and "Use sound" on a new post or story. Every table and function here is
-- service-only: the server checks who is asking before it calls them.

CREATE TABLE IF NOT EXISTS public.sounds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('original', 'song', 'upload')),
  title text NOT NULL DEFAULT '' CHECK (char_length(title) <= 120),
  artist text NOT NULL DEFAULT '' CHECK (char_length(artist) <= 120),
  owner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  source_video_id uuid UNIQUE REFERENCES public.videos(id) ON DELETE SET NULL,
  audio_path text CHECK (audio_path ~ '^sounds/[0-9a-f-]{36}\.m4a$'),
  cover_path text CHECK (cover_path ~ '^sounds/[0-9a-f-]{36}-cover\.(jpg|webp)$'),
  duration_seconds numeric(8,2) CHECK (duration_seconds IS NULL OR duration_seconds BETWEEN 0 AND 900),
  -- null = not checked yet (originals are checked by the server's sound job), false = silent.
  has_audio boolean,
  process_attempts smallint NOT NULL DEFAULT 0,
  licence text NOT NULL DEFAULT '' CHECK (char_length(licence) <= 300),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'hidden')),
  hidden_reason text CHECK (hidden_reason IS NULL OR char_length(hidden_reason) <= 300),
  added_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (kind <> 'song' OR audio_path IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS sounds_owner_idx ON public.sounds(owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS sounds_pending_idx ON public.sounds(created_at)
  WHERE kind = 'original' AND has_audio IS NULL AND audio_path IS NULL AND process_attempts < 3;
ALTER TABLE public.sounds ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sounds FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.sound_saves (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sound_id uuid NOT NULL REFERENCES public.sounds(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, sound_id)
);
CREATE INDEX IF NOT EXISTS sound_saves_user_idx ON public.sound_saves(user_id, created_at DESC);
ALTER TABLE public.sound_saves ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sound_saves FROM anon, authenticated;

ALTER TABLE public.videos ADD COLUMN IF NOT EXISTS sound_id uuid REFERENCES public.sounds(id) ON DELETE SET NULL;
ALTER TABLE public.videos ADD COLUMN IF NOT EXISTS media_kind text NOT NULL DEFAULT 'video'
  CHECK (media_kind IN ('video', 'photos'));
CREATE INDEX IF NOT EXISTS videos_sound_idx ON public.videos(sound_id, created_at DESC) WHERE deleted_at IS NULL;
ALTER TABLE public.stories ADD COLUMN IF NOT EXISTS sound_id uuid REFERENCES public.sounds(id) ON DELETE SET NULL;

-- Songs people add from their phone are uploaded to their own folder first (then the server turns
-- them into sounds/<id>.m4a and deletes the upload).
UPDATE storage.buckets SET allowed_mime_types = ARRAY(SELECT DISTINCT unnest(coalesce(allowed_mime_types, '{}'::text[]) ||
  ARRAY['audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/m4a', 'audio/aac', 'audio/ogg', 'audio/wav',
        'audio/x-wav', 'audio/webm', 'audio/3gpp', 'audio/amr', 'audio/flac', 'audio/x-flac', 'audio/opus']))
WHERE id = 'videos';

-- Who may see / use a sound: songs always; a person's sounds only while their account is open,
-- not blocked, not private to the viewer; an original only while its post is visible to the viewer
-- (or kept after the post was deleted because others used it); a phone song once a public post uses it.
CREATE OR REPLACE FUNCTION public.sound_visible(_actor uuid, _s public.sounds)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT CASE
    WHEN _s.id IS NULL OR _s.status <> 'active' OR _s.has_audio IS FALSE THEN false
    WHEN _s.kind = 'song' THEN _s.audio_path IS NOT NULL
    WHEN _s.owner_id IS NULL THEN false
    WHEN _s.owner_id = _actor THEN EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = _actor AND p.closed_at IS NULL)
    WHEN NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = _s.owner_id AND p.closed_at IS NULL
        AND (NOT coalesce(p.private_account, false)
             OR EXISTS (SELECT 1 FROM public.follows f WHERE f.follower_id = _actor AND f.followed_id = p.id))) THEN false
    WHEN public.accounts_blocked(_actor, _s.owner_id) THEN false
    WHEN _s.kind = 'original' THEN
      EXISTS (SELECT 1 FROM public.videos v WHERE v.id = _s.source_video_id AND v.deleted_at IS NULL
        AND (v.visibility = 'public' OR (v.visibility = 'followers'
             AND EXISTS (SELECT 1 FROM public.follows f WHERE f.follower_id = _actor AND f.followed_id = v.author_id))))
      OR (_s.source_video_id IS NULL AND _s.audio_path IS NOT NULL)
    ELSE EXISTS (SELECT 1 FROM public.videos v WHERE v.sound_id = _s.id AND v.deleted_at IS NULL AND v.visibility = 'public')
  END $$;

CREATE OR REPLACE FUNCTION public.sound_json(_actor uuid, _s public.sounds)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT jsonb_build_object(
    'id', _s.id, 'kind', _s.kind, 'title', _s.title, 'artist', _s.artist,
    'owner', (SELECT jsonb_build_object('id', p.id, 'name', p.display_name, 'username', p.username, 'avatar_url', p.avatar_url)
              FROM public.profiles p WHERE p.id = _s.owner_id AND p.closed_at IS NULL),
    'audio_path', _s.audio_path, 'cover_path', _s.cover_path,
    'source_video_id', v.id, 'source_path', v.video_path, 'source_thumb', v.thumb_path,
    'duration', coalesce(_s.duration_seconds, v.duration_seconds),
    'uses', (SELECT count(*) FROM public.videos u WHERE u.sound_id = _s.id AND u.deleted_at IS NULL AND u.visibility = 'public'),
    'saved', EXISTS (SELECT 1 FROM public.sound_saves x WHERE x.user_id = _actor AND x.sound_id = _s.id),
    'created_at', _s.created_at)
  FROM (SELECT 1) one
  LEFT JOIN public.videos v ON v.id = _s.source_video_id AND v.deleted_at IS NULL $$;

-- The sound picker: hot (most used this week), for_you, saved, recent (sounds you used), search.
CREATE OR REPLACE FUNCTION public.sound_feed(_actor uuid, _tab text, _q text DEFAULT '', _limit integer DEFAULT 30,
  _offset integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE lim int := least(greatest(coalesce(_limit, 30), 1), 50); off int := least(greatest(coalesce(_offset, 0), 0), 2000);
  q text := btrim(public.kt_search_norm(coalesce(_q, ''))); pat text; res jsonb; BEGIN
  IF _actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501'; END IF;
  IF _tab = 'saved' THEN
    SELECT coalesce(jsonb_agg(public.sound_json(_actor, s) ORDER BY x.created_at DESC), '[]'::jsonb) INTO res
    FROM (SELECT x.sound_id, x.created_at FROM public.sound_saves x JOIN public.sounds s ON s.id = x.sound_id
          WHERE x.user_id = _actor AND public.sound_visible(_actor, s)
          ORDER BY x.created_at DESC LIMIT lim OFFSET off) x
    JOIN public.sounds s ON s.id = x.sound_id;
  ELSIF _tab = 'recent' THEN
    WITH used AS (
      SELECT v.sound_id AS id, v.created_at AS at FROM public.videos v
      WHERE v.author_id = _actor AND v.sound_id IS NOT NULL AND v.deleted_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM public.sounds o WHERE o.id = v.sound_id AND o.source_video_id = v.id)
      UNION ALL
      SELECT st.sound_id, st.created_at FROM public.stories st WHERE st.user_id = _actor AND st.sound_id IS NOT NULL
      UNION ALL
      SELECT s.id, s.created_at FROM public.sounds s WHERE s.owner_id = _actor AND s.kind = 'upload'
    ), latest AS (SELECT id, max(at) AS at FROM used GROUP BY id)
    SELECT coalesce(jsonb_agg(public.sound_json(_actor, s) ORDER BY l.at DESC), '[]'::jsonb) INTO res
    FROM (SELECT l.id, l.at FROM latest l JOIN public.sounds s ON s.id = l.id
          WHERE public.sound_visible(_actor, s) ORDER BY l.at DESC LIMIT lim OFFSET off) l
    JOIN public.sounds s ON s.id = l.id;
  ELSIF _tab = 'search' THEN
    IF q = '' THEN RETURN '[]'::jsonb; END IF;
    pat := '%' || replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
    WITH m AS (
      SELECT s.id, s.created_at,
        CASE WHEN public.kt_search_norm(s.title) = q THEN 0
             WHEN public.kt_search_norm(s.title) LIKE ltrim(pat, '%') THEN 1
             WHEN public.kt_search_norm(s.artist) LIKE ltrim(pat, '%')
               OR public.kt_search_norm(coalesce(p.display_name, '')) LIKE ltrim(pat, '%')
               OR lower(coalesce(p.username, '')) LIKE ltrim(pat, '%') THEN 2
             ELSE 3 END AS rank,
        (SELECT count(*) FROM public.videos u WHERE u.sound_id = s.id AND u.deleted_at IS NULL AND u.visibility = 'public') AS uses
      FROM public.sounds s LEFT JOIN public.profiles p ON p.id = s.owner_id
      WHERE s.status = 'active' AND coalesce(s.has_audio, true)
        AND (public.kt_search_norm(s.title) LIKE pat OR public.kt_search_norm(s.artist) LIKE pat
             OR public.kt_search_norm(coalesce(p.display_name, '')) LIKE pat OR lower(coalesce(p.username, '')) LIKE pat)
        AND public.sound_visible(_actor, s)
      ORDER BY 3, 4 DESC, s.created_at DESC LIMIT lim OFFSET off)
    SELECT coalesce(jsonb_agg(public.sound_json(_actor, s) ORDER BY m.rank, m.uses DESC, m.created_at DESC), '[]'::jsonb)
      INTO res FROM m JOIN public.sounds s ON s.id = m.id;
  ELSE
    WITH cand AS (
      SELECT s.id, s.kind, s.owner_id, s.created_at FROM public.sounds s
      WHERE s.status = 'active' AND coalesce(s.has_audio, true)
        AND (s.kind = 'song' OR EXISTS (SELECT 1 FROM public.videos u WHERE u.sound_id = s.id AND u.deleted_at IS NULL
                                          AND u.visibility = 'public'))
        AND public.sound_visible(_actor, s)
      ORDER BY s.created_at DESC LIMIT 3000
    ), stats AS (
      SELECT c.*,
        (SELECT count(*) FROM public.videos u WHERE u.sound_id = c.id AND u.deleted_at IS NULL AND u.visibility = 'public')::numeric AS uses,
        (SELECT count(*) FROM public.videos u WHERE u.sound_id = c.id AND u.deleted_at IS NULL AND u.visibility = 'public'
           AND u.created_at > now() - interval '7 days')::numeric AS week,
        EXISTS (SELECT 1 FROM public.follows f WHERE f.follower_id = _actor AND f.followed_id = c.owner_id) AS followed
      FROM cand c
    ), ranked AS (
      SELECT id, created_at, CASE WHEN _tab = 'hot' THEN week * 10 + uses
        ELSE week * 4 + ln(1 + uses) * 3 + (CASE WHEN kind = 'song' THEN 3 ELSE 0 END) + (CASE WHEN followed THEN 4 ELSE 0 END)
             - extract(epoch FROM now() - created_at) / 86400 * 0.05 END AS score
      FROM stats ORDER BY 3 DESC, created_at DESC LIMIT lim OFFSET off)
    SELECT coalesce(jsonb_agg(public.sound_json(_actor, s) ORDER BY r.score DESC, r.created_at DESC), '[]'::jsonb)
      INTO res FROM ranked r JOIN public.sounds s ON s.id = r.id;
  END IF;
  RETURN res;
END $$;

CREATE OR REPLACE FUNCTION public.sound_info(_actor uuid, _sound uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT CASE WHEN public.sound_visible(_actor, s) THEN public.sound_json(_actor, s) END
  FROM public.sounds s WHERE s.id = _sound $$;

-- Small cards for the feed: the name under a post and the picture on its spinning disc.
CREATE OR REPLACE FUNCTION public.sound_cards(_actor uuid, _ids uuid[])
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'kind', s.kind, 'title', s.title, 'artist', s.artist,
    'owner_name', coalesce(nullif(p.display_name, ''), p.username), 'owner_avatar', p.avatar_url,
    'cover_path', s.cover_path, 'usable', public.sound_visible(_actor, s))), '[]'::jsonb)
  FROM public.sounds s LEFT JOIN public.profiles p ON p.id = s.owner_id AND p.closed_at IS NULL
  WHERE s.id = ANY ((_ids)[1:100]) $$;

CREATE OR REPLACE FUNCTION public.sound_save(_actor uuid, _sound uuid, _save boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE s public.sounds%ROWTYPE; BEGIN
  SELECT * INTO s FROM public.sounds WHERE id = _sound;
  IF NOT FOUND OR (_save AND NOT public.sound_visible(_actor, s)) THEN
    RAISE EXCEPTION 'Sound unavailable' USING ERRCODE = 'P0002'; END IF;
  IF _save THEN
    IF (SELECT count(*) FROM public.sound_saves WHERE user_id = _actor) >= 500 THEN
      RAISE EXCEPTION 'Too many saved sounds' USING ERRCODE = 'P0001'; END IF;
    INSERT INTO public.sound_saves(user_id, sound_id) VALUES (_actor, _sound) ON CONFLICT DO NOTHING;
  ELSE
    DELETE FROM public.sound_saves WHERE user_id = _actor AND sound_id = _sound;
  END IF;
  RETURN jsonb_build_object('saved', _save);
END $$;

-- The server's sound job: one original sound whose audio was not taken out of its post yet.
CREATE OR REPLACE FUNCTION public.sound_claim_job()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE s public.sounds%ROWTYPE; v public.videos%ROWTYPE; BEGIN
  SELECT * INTO s FROM public.sounds
  WHERE kind = 'original' AND has_audio IS NULL AND audio_path IS NULL AND process_attempts < 3
    AND source_video_id IS NOT NULL
  ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED;
  IF NOT FOUND THEN RETURN NULL; END IF;
  UPDATE public.sounds SET process_attempts = process_attempts + 1 WHERE id = s.id;
  SELECT * INTO v FROM public.videos WHERE id = s.source_video_id;
  RETURN jsonb_build_object('id', s.id, 'video_path', v.video_path, 'deleted', v.deleted_at IS NOT NULL);
END $$;

-- Admin -> Music.
CREATE OR REPLACE FUNCTION public.admin_sounds(_actor uuid, _q text DEFAULT '', _kind text DEFAULT 'all')
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE q text := btrim(public.kt_search_norm(coalesce(_q, ''))); pat text; BEGIN
  IF NOT public.has_role(_actor, 'admin') THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE = '42501'; END IF;
  pat := '%' || replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  RETURN coalesce((SELECT jsonb_agg(x ORDER BY (x->>'kind') = 'song' DESC, (x->>'uses')::int DESC, x->>'created_at' DESC)
  FROM (SELECT jsonb_build_object('id', s.id, 'kind', s.kind, 'title', s.title, 'artist', s.artist, 'status', s.status,
      'hidden_reason', s.hidden_reason, 'licence', s.licence, 'audio_path', s.audio_path, 'cover_path', s.cover_path,
      'source_path', v.video_path, 'source_video_id', v.id, 'duration', coalesce(s.duration_seconds, v.duration_seconds),
      'has_audio', s.has_audio, 'created_at', s.created_at,
      'owner', CASE WHEN p.id IS NOT NULL THEN jsonb_build_object('id', p.id, 'name', p.display_name, 'username', p.username) END,
      'uses', (SELECT count(*) FROM public.videos u WHERE u.sound_id = s.id AND u.deleted_at IS NULL)) x
    FROM public.sounds s
    LEFT JOIN public.profiles p ON p.id = s.owner_id
    LEFT JOIN public.videos v ON v.id = s.source_video_id AND v.deleted_at IS NULL
    WHERE (_kind = 'all' OR (_kind = 'hidden' AND s.status = 'hidden') OR (s.kind = _kind AND _kind <> 'hidden'))
      AND (s.kind <> 'original' OR s.has_audio IS NOT FALSE)
      AND (q = '' OR public.kt_search_norm(s.title) LIKE pat OR public.kt_search_norm(s.artist) LIKE pat
           OR public.kt_search_norm(coalesce(p.display_name, '')) LIKE pat OR lower(coalesce(p.username, '')) LIKE pat)
    ORDER BY (s.kind = 'song') DESC, s.created_at DESC LIMIT 300) q), '[]'::jsonb);
END $$;

CREATE OR REPLACE FUNCTION public.admin_sound_add(_actor uuid, _id uuid, _title text, _artist text, _licence text,
  _audio_path text, _cover_path text, _duration numeric)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE s public.sounds%ROWTYPE; BEGIN
  IF NOT public.has_role(_actor, 'admin') THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE = '42501'; END IF;
  IF btrim(coalesce(_title, '')) = '' THEN RAISE EXCEPTION 'Title required' USING ERRCODE = '22023'; END IF;
  INSERT INTO public.sounds(id, kind, title, artist, licence, audio_path, cover_path, duration_seconds, has_audio, added_by)
  VALUES (_id, 'song', left(btrim(_title), 120), left(btrim(coalesce(_artist, '')), 120), left(btrim(coalesce(_licence, '')), 300),
    _audio_path, _cover_path, _duration, true, _actor) RETURNING * INTO s;
  INSERT INTO public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
    VALUES (_actor, 'sound.add', 'sounds', s.id, jsonb_build_object('title', s.title, 'artist', s.artist, 'licence', s.licence));
  RETURN jsonb_build_object('id', s.id);
END $$;

CREATE OR REPLACE FUNCTION public.admin_sound_status(_actor uuid, _sound uuid, _status text, _reason text DEFAULT '')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE s public.sounds%ROWTYPE; BEGIN
  IF NOT public.has_role(_actor, 'admin') THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE = '42501'; END IF;
  IF _status NOT IN ('active', 'hidden') OR char_length(coalesce(_reason, '')) > 300 THEN
    RAISE EXCEPTION 'Invalid status' USING ERRCODE = '22023'; END IF;
  UPDATE public.sounds SET status = _status, hidden_reason = CASE WHEN _status = 'hidden' THEN nullif(btrim(coalesce(_reason, '')), '') END
    WHERE id = _sound RETURNING * INTO s;
  IF NOT FOUND THEN RAISE EXCEPTION 'Sound not found' USING ERRCODE = 'P0002'; END IF;
  INSERT INTO public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
    VALUES (_actor, CASE WHEN _status = 'hidden' THEN 'sound.hide' ELSE 'sound.show' END, 'sounds', s.id,
      jsonb_build_object('title', s.title, 'kind', s.kind, 'reason', coalesce(_reason, '')));
  RETURN jsonb_build_object('status', s.status,
    'videos', (SELECT count(*) FROM public.videos u WHERE u.sound_id = s.id AND u.deleted_at IS NULL));
END $$;

-- A closed account's own sounds go with it (their files are removed by the server's closure step).
CREATE OR REPLACE FUNCTION public.sounds_on_account_closed()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$ BEGIN
  DELETE FROM public.sounds WHERE owner_id = NEW.id AND kind IN ('original', 'upload');
  DELETE FROM public.sound_saves WHERE user_id = NEW.id;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS profiles_sounds_closed ON public.profiles;
CREATE TRIGGER profiles_sounds_closed AFTER UPDATE OF closed_at ON public.profiles
  FOR EACH ROW WHEN (OLD.closed_at IS NULL AND NEW.closed_at IS NOT NULL)
  EXECUTE FUNCTION public.sounds_on_account_closed();

DO $$ DECLARE f text; BEGIN
  FOREACH f IN ARRAY ARRAY['sound_visible(uuid,public.sounds)', 'sound_json(uuid,public.sounds)',
    'sound_feed(uuid,text,text,integer,integer)', 'sound_info(uuid,uuid)', 'sound_cards(uuid,uuid[])',
    'sound_save(uuid,uuid,boolean)', 'sound_claim_job()', 'admin_sounds(uuid,text,text)',
    'admin_sound_add(uuid,uuid,text,text,text,text,text,numeric)', 'admin_sound_status(uuid,uuid,text,text)',
    'sounds_on_account_closed()'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', f);
  END LOOP;
END $$;

-- Every post so far gets its own original sound (its name is the "Sound name" the creator typed).
INSERT INTO public.sounds(kind, title, owner_id, source_video_id, duration_seconds, created_at)
SELECT 'original', left(coalesce(v.sound_title, ''), 120), v.author_id, v.id,
  CASE WHEN v.duration_seconds BETWEEN 0 AND 900 THEN round(v.duration_seconds, 2) END, v.created_at
FROM public.videos v
WHERE v.deleted_at IS NULL AND v.sound_id IS NULL AND v.media_kind = 'video'
  AND NOT EXISTS (SELECT 1 FROM public.sounds s WHERE s.source_video_id = v.id);
UPDATE public.videos v SET sound_id = s.id FROM public.sounds s
WHERE s.source_video_id = v.id AND v.sound_id IS NULL;

-- Later (migration sounds_backfill_job): posts made by an older server, or any post that has no
-- sound yet, get their own original sound. The server's sound job calls it before it looks for work.
CREATE OR REPLACE FUNCTION public.sound_backfill()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE n int; BEGIN
  WITH made AS (
    INSERT INTO public.sounds(kind, title, owner_id, source_video_id, duration_seconds, created_at)
    SELECT 'original', left(coalesce(v.sound_title, ''), 120), v.author_id, v.id,
      CASE WHEN v.duration_seconds BETWEEN 0 AND 900 THEN round(v.duration_seconds, 2) END, v.created_at
    FROM public.videos v
    WHERE v.deleted_at IS NULL AND v.sound_id IS NULL AND v.media_kind = 'video'
      AND NOT EXISTS (SELECT 1 FROM public.sounds s WHERE s.source_video_id = v.id)
    ORDER BY v.created_at LIMIT 200
    RETURNING id, source_video_id)
  UPDATE public.videos v SET sound_id = made.id FROM made WHERE v.id = made.source_video_id AND v.sound_id IS NULL;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.sound_backfill() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sound_backfill() TO service_role;

-- Later (migration story_feed_sound): story_feed gives each story its `sound` (additive: id, kind,
-- title, artist, owner_name, owner_avatar, cover_path, usable) from stories.sound_id, so the story
-- viewer shows "♫ name" and opens the sound page. Same function as before otherwise.
