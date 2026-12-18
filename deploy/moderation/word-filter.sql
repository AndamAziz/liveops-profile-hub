-- Kurd Tik: one blocked-word list for every comment (LIVE chat and video comments), and the log
-- of the picture check (src/lib/media-check.server.ts). Migration moderation_word_filter.
--
-- kt_word_norm folds the usual tricks before matching: NFKC (fancy letters), Arabic letter forms
-- onto Kurdish ones (like kt_search_norm: ي ى ێ → ی, ك → ک, ة ه → ە, ۆ ؤ → و, ڵ → ل, ڕ → ر …),
-- harakat, tatweel and invisible characters, Arabic-Indic digits, Latin accents (î → i),
-- everything that is not a letter or digit becomes a space, and repeated letters are one
-- ("fuuuck", "قەحپەەە"). kt_bad_word also joins letters typed one by one ("f u c k") and tries
-- words without a leading ال / وال / بال / یا. Modes: word (the whole word), start (a word that
-- begins with it: Kurdish and Arabic endings), part (anywhere in a word); an entry with a space
-- is a phrase.

CREATE OR REPLACE FUNCTION public.kt_word_norm(_t text)
 RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path TO ''
AS $$
  select btrim(regexp_replace(regexp_replace(regexp_replace(
    translate(
      lower(translate(normalize(coalesce(_t, ''), NFKC),
        'يىێكةهأإآٱۆؤڵڕڤ٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹،؛؟٪٫٬٭۔',
        'یییکەەااااوولرف01234567890123456789         ')),
      'îêûçşàáâäèéëìíïòóôöùúüñ', 'ieucsaaaaeeeiiioooouuun'),
    '[\u0640\u200b-\u200f\u2060\ufeff\u064b-\u0670]', '', 'g'),
    '[^a-z0-9\u00c0-\u024f\u0620-\u064a\u0660-\u0669\u066e-\u06d3\u06d5\u06ee-\u06ff\u0750-\u077f]+', ' ', 'g'),
    '(.)\1+', '\1', 'g'))
$$;

CREATE TABLE IF NOT EXISTS public.blocked_words (
  word text PRIMARY KEY CHECK (char_length(btrim(word)) BETWEEN 2 AND 60),
  norm text GENERATED ALWAYS AS (public.kt_word_norm(word)) STORED,
  mode text NOT NULL DEFAULT 'start' CHECK (mode IN ('word', 'start', 'part')),
  added_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (char_length(public.kt_word_norm(word)) >= 2)
);
ALTER TABLE public.blocked_words ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.blocked_words FROM PUBLIC, anon, authenticated;

-- The matching word (as the list has it), or null when the text is clean.
CREATE OR REPLACE FUNCTION public.kt_bad_word(_t text)
 RETURNS text LANGUAGE plpgsql STABLE SET search_path TO ''
AS $$
DECLARE
  n text := public.kt_word_norm(_t);
  toks text[];
  extra text[] := '{}';
  run text := '';
  tok text;
  hit text;
BEGIN
  IF n = '' THEN RETURN NULL; END IF;
  toks := regexp_split_to_array(n, ' ');
  -- Letters typed one by one ("f u c k", "ق ح ب ە") make one more word.
  FOREACH tok IN ARRAY toks || ARRAY[''] LOOP
    IF char_length(tok) = 1 THEN run := run || tok;
    ELSE
      IF char_length(run) >= 3 THEN extra := extra || run; END IF;
      run := '';
    END IF;
  END LOOP;
  -- Arabic article / conjunction in front of a word.
  extra := extra || ARRAY(
    SELECT regexp_replace(t, '^(وال|بال|ال|یا)', '') FROM unnest(toks) t
     WHERE t ~ '^(وال|بال|ال|یا)' AND char_length(regexp_replace(t, '^(وال|بال|ال|یا)', '')) >= 2);
  toks := toks || extra;
  SELECT w.word INTO hit
    FROM public.blocked_words w, unnest(toks) t
   WHERE position(' ' IN w.norm) = 0
     AND ((w.mode = 'word' AND t = w.norm)
       OR (w.mode = 'start' AND left(t, char_length(w.norm)) = w.norm)
       OR (w.mode = 'part' AND strpos(t, w.norm) > 0))
   LIMIT 1;
  IF hit IS NULL THEN
    SELECT w.word INTO hit FROM public.blocked_words w
     WHERE position(' ' IN w.norm) > 0 AND strpos(' ' || n || ' ', ' ' || w.norm || ' ') > 0
     LIMIT 1;
  END IF;
  RETURN hit;
END $$;
REVOKE ALL ON FUNCTION public.kt_bad_word(text) FROM PUBLIC, anon, authenticated;

-- LIVE chat: the app's list, then the host's own keyword filters (as before).
CREATE OR REPLACE FUNCTION public.enforce_room_chat()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$ BEGIN
IF NOT public.can_access_live_room(NEW.user_id,NEW.room_id) OR NOT EXISTS(SELECT 1 FROM public.live_rooms WHERE id=NEW.room_id AND status='live' AND comments_enabled) OR EXISTS(SELECT 1 FROM public.room_user_controls WHERE room_id=NEW.room_id AND user_id=NEW.user_id AND (blocked OR muted_until>clock_timestamp())) THEN RAISE EXCEPTION 'Comments disabled or muted' USING ERRCODE='42501'; END IF;
IF public.kt_bad_word(NEW.body) IS NOT NULL THEN RAISE EXCEPTION 'Comment filtered' USING ERRCODE='22023'; END IF;
IF EXISTS(SELECT 1 FROM public.live_rooms r,unnest(r.keyword_filters) word WHERE r.id=NEW.room_id AND position(lower(word) in lower(NEW.body))>0) THEN RAISE EXCEPTION 'Comment filtered' USING ERRCODE='22023'; END IF; RETURN NEW; END; $function$;

-- Video comments.
CREATE OR REPLACE FUNCTION public.video_comments_words()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$ BEGIN
  IF public.kt_bad_word(NEW.body) IS NOT NULL THEN
    RAISE EXCEPTION 'Comment filtered' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.video_comments_words() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS video_comments_words ON public.video_comments;
CREATE TRIGGER video_comments_words BEFORE INSERT OR UPDATE OF body ON public.video_comments
  FOR EACH ROW EXECUTE FUNCTION public.video_comments_words();

-- Admin → Words (service-only, admin-checked, audited).
CREATE OR REPLACE FUNCTION public.admin_blocked_words(_actor uuid, _q text DEFAULT '')
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ BEGIN
  IF NOT public.has_role(_actor, 'admin') THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE = '42501'; END IF;
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('word', w.word, 'mode', w.mode, 'created_at', w.created_at) ORDER BY w.created_at DESC, w.word)
    FROM public.blocked_words w
   WHERE coalesce(btrim(_q), '') = '' OR strpos(w.norm, public.kt_word_norm(_q)) > 0 OR strpos(w.word, btrim(_q)) > 0), '[]'::jsonb);
END $$;

CREATE OR REPLACE FUNCTION public.admin_word_add(_actor uuid, _word text, _mode text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$ DECLARE w text := btrim(_word); BEGIN
  IF NOT public.has_role(_actor, 'admin') THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE = '42501'; END IF;
  IF char_length(public.kt_word_norm(w)) < 2 OR char_length(w) > 60 THEN RAISE EXCEPTION 'Invalid word' USING ERRCODE = '22023'; END IF;
  INSERT INTO public.blocked_words(word, mode, added_by) VALUES (w, _mode, _actor)
    ON CONFLICT (word) DO UPDATE SET mode = excluded.mode;
  INSERT INTO public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
    VALUES (_actor, 'words.add', 'blocked_word', NULL, jsonb_build_object('word', w, 'mode', _mode));
  RETURN jsonb_build_object('word', w, 'mode', _mode);
END $$;

CREATE OR REPLACE FUNCTION public.admin_word_remove(_actor uuid, _word text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$ BEGIN
  IF NOT public.has_role(_actor, 'admin') THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE = '42501'; END IF;
  DELETE FROM public.blocked_words WHERE word = btrim(_word);
  INSERT INTO public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
    VALUES (_actor, 'words.remove', 'blocked_word', NULL, jsonb_build_object('word', btrim(_word)));
  RETURN jsonb_build_object('removed', btrim(_word));
END $$;

CREATE OR REPLACE FUNCTION public.admin_word_test(_actor uuid, _text text)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ BEGIN
  IF NOT public.has_role(_actor, 'admin') THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE = '42501'; END IF;
  RETURN jsonb_build_object('hit', public.kt_bad_word(_text), 'norm', public.kt_word_norm(_text));
END $$;

REVOKE ALL ON FUNCTION public.admin_blocked_words(uuid, text), public.admin_word_add(uuid, text, text),
  public.admin_word_remove(uuid, text), public.admin_word_test(uuid, text) FROM PUBLIC, anon, authenticated;

-- The picture check's log (src/lib/media-check.server.ts): one row per checked file.
CREATE TABLE IF NOT EXISTS public.media_checks (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL,
  place text NOT NULL CHECK (place IN ('video', 'photos', 'thumb', 'story', 'avatar', 'cover', 'live_bg')),
  verdict text NOT NULL CHECK (verdict IN ('ok', 'refused', 'error', 'skipped')),
  score real,
  frames integer NOT NULL DEFAULT 0,
  ms integer NOT NULL DEFAULT 0,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS media_checks_created ON public.media_checks (created_at DESC);
CREATE INDEX IF NOT EXISTS media_checks_refused ON public.media_checks (created_at DESC) WHERE verdict = 'refused';
ALTER TABLE public.media_checks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.media_checks FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.media_checks TO service_role;
GRANT USAGE ON SEQUENCE public.media_checks_id_seq TO service_role;

-- Admin → Words also shows the last refused pictures (who, where, when; the files are gone).
CREATE OR REPLACE FUNCTION public.admin_media_refusals(_actor uuid, _limit integer DEFAULT 50)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ BEGIN
  IF NOT public.has_role(_actor, 'admin') THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE = '42501'; END IF;
  RETURN jsonb_build_object(
    'refused', coalesce((SELECT jsonb_agg(jsonb_build_object('at', m.created_at, 'place', m.place, 'score', m.score,
        'user', jsonb_build_object('id', p.id, 'name', coalesce(p.display_name, ''), 'username', p.username)) ORDER BY m.created_at DESC)
      FROM (SELECT * FROM public.media_checks WHERE verdict = 'refused' ORDER BY created_at DESC LIMIT least(greatest(_limit, 1), 200)) m
      LEFT JOIN public.profiles p ON p.id = m.user_id), '[]'::jsonb),
    'week', (SELECT jsonb_build_object(
        'checked', count(*) FILTER (WHERE verdict IN ('ok', 'refused')),
        'refused', count(*) FILTER (WHERE verdict = 'refused'),
        'errors', count(*) FILTER (WHERE verdict = 'error'),
        'skipped', count(*) FILTER (WHERE verdict = 'skipped'))
      FROM public.media_checks WHERE created_at > now() - interval '7 days'));
END $$;
REVOKE ALL ON FUNCTION public.admin_media_refusals(uuid, integer) FROM PUBLIC, anon, authenticated;

-- A starter list (the owner adds and removes words in Admin → Words). Short words and words that
-- are also normal words elsewhere match whole words only (حیز, not حیزب = party; کیر, not کیرکوک; قوز, not قوزاخ); Kurmanji "kir"
-- (did) and "hiz" (love) are left out.
INSERT INTO public.blocked_words(word, mode) VALUES
  -- Kurdish (Sorani / Badini, Arabic script)
  ('قەحپە','part'),('قەحبە','part'),('حیز','word'),('حیزە','word'),('سەگباب','start'),('سەگبەباب','start'),
  ('بێناموس','start'),('بێشەرەف','start'),('دەیوس','start'),('دەیووس','start'),('گاندن','start'),
  ('گانکەر','start'),('قوزەڵقورت','start'),('گووخۆر','start'),
  ('کیر','word'),('کیرم','word'),('کیرت','word'),('کیری','word'),('کیرێ','word'),('کیرە','word'),('کیرەکەم','word'),
  ('قوز','word'),('قوزت','word'),('قوزی','word'),('قوزە','word'),('قوزێ','word'),('قوزا','word'),('قوزەکەی','word'),
  ('زۆڵ','word'),('زۆڵە','word'),('بگێم','word'),('دەگێم','word'),('دەیگێم','word'),('بیگێم','word'),
  ('دەتگێم','word'),('دەیگێن','word'),('بیگێن','word'),('گانم','word'),('گانت','word'),('قوون','word'),
  ('گون','word'),('سکس','start'),('پۆرن','start'),
  ('بێ ناموس','word'),('بێ شەرەف','word'),('سەگ باب','word'),
  -- Kurdish (Latin)
  ('qahpa','start'),('qahpe','start'),('qehpe','start'),('qehbe','start'),('qahba','start'),
  ('sagbab','start'),('segbab','start'),('benamus','start'),('bisheref','start'),('bisharaf','start'),
  ('dayus','word'),('dayous','word'),('dayos','word'),('bgem','word'),('bigem','word'),
  ('degem','word'),('dagem','word'),('dagam','word'),('zol','word'),
  -- Arabic
  ('قحبة','part'),('شرموط','start'),('عاهر','start'),('منيوك','start'),('منيك','start'),
  ('لوطي','start'),('مخنث','start'),('ديوث','start'),('قواد','start'),('كسمك','start'),
  ('كسختك','start'),('انيك','word'),('انيكك','word'),('انيكم','word'),('انيكها','word'),
  ('انيچ','word'),('انيچك','word'),('نيك','word'),('ينيك','word'),('نيچ','word'),
  ('كس','word'),('كسك','word'),('طيز','start'),('زب','word'),('زبي','word'),('زبك','word'),
  ('عير','word'),('عيري','word'),('عيرك','word'),('خول','word'),('خرا','word'),('خرة','word'),
  ('عرص','word'),('معرص','start'),('متناك','start'),
  ('ابن الحرام','word'),('ولد الحرام','word'),('ابن الكلب','word'),('يا كلب','word'),
  ('كلب ابن كلب','word'),('يلعن دينك','word'),('يلعن ابوك','word'),('يلعن امك','word'),
  -- Arabic (Latin / Arabizi)
  ('kos','word'),('kosomak','start'),('kosomk','start'),('ksomk','start'),('sharmoota','start'),
  ('sharmouta','start'),('sharmota','start'),('sharmut','start'),('a7a','word'),
  ('ayre','word'),('ayri','word'),('3ir','word'),('3eer','word'),('zeb','word'),('zebi','word'),
  ('manyak','start'),('manyok','start'),('khawal','start'),('5awal','start'),
  ('kahba','start'),('kahbe','start'),('ga7ba','start'),('qa7ba','start'),('9a7ba','start'),
  -- English
  ('fuck','part'),('shit','word'),('shitty','word'),('bullshit','word'),('bitch','start'),
  ('cunt','start'),('dick','word'),('dicks','word'),('pussy','word'),('whore','start'),
  ('slut','start'),('asshole','start'),('bastard','start'),('faggot','start'),('fag','word'),
  ('nigger','start'),('nigga','start'),('porn','start'),('nude','word'),('nudes','word'),('boobs','word')
ON CONFLICT (word) DO NOTHING;
