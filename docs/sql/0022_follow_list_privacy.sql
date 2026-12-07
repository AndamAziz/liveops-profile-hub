-- 0022: who can see a person's Following / Followers lists (Everyone, Followers, Only me).
-- Applied as migration "follow_list_privacy". Enforced in community_snapshot, so a hidden
-- list returns no rows to anyone but the owner; the counts stay public, as on TikTok.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS following_list_visibility text NOT NULL DEFAULT 'everyone',
  ADD COLUMN IF NOT EXISTS followers_list_visibility text NOT NULL DEFAULT 'everyone';
DO $$ BEGIN
  ALTER TABLE public.profiles ADD CONSTRAINT profiles_following_list_visibility_check
    CHECK (following_list_visibility IN ('everyone','followers','only_me'));
  ALTER TABLE public.profiles ADD CONSTRAINT profiles_followers_list_visibility_check
    CHECK (followers_list_visibility IN ('everyone','followers','only_me'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE OR REPLACE FUNCTION public.follow_list_visible(_actor uuid, _owner uuid, _feed text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT _actor = _owner OR COALESCE((
    SELECT CASE CASE WHEN _feed = 'followed' THEN p.following_list_visibility
                     ELSE p.followers_list_visibility END
             WHEN 'everyone' THEN true
             WHEN 'followers' THEN EXISTS (SELECT 1 FROM public.follows f
                                           WHERE f.follower_id = _actor AND f.followed_id = _owner)
             ELSE false END
    FROM public.profiles p WHERE p.id = _owner), false);
$$;
REVOKE ALL ON FUNCTION public.follow_list_visible(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.follow_list_visible(uuid, uuid, text) TO service_role;

CREATE OR REPLACE FUNCTION public.set_follow_privacy(_actor uuid, _following text, _followers text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF _following NOT IN ('everyone','followers','only_me') OR _followers NOT IN ('everyone','followers','only_me') THEN
    RAISE EXCEPTION 'Invalid privacy value' USING ERRCODE = '22023';
  END IF;
  UPDATE public.profiles SET following_list_visibility = _following, followers_list_visibility = _followers
   WHERE id = _actor AND closed_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account unavailable' USING ERRCODE = '42501'; END IF;
  RETURN jsonb_build_object('following', _following, 'followers', _followers);
END $$;
REVOKE ALL ON FUNCTION public.set_follow_privacy(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_follow_privacy(uuid, text, text) TO service_role;

-- own_account_info also reports the two settings.
CREATE OR REPLACE FUNCTION public.own_account_info(_actor uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT jsonb_build_object(
    'email', u.email,
    'created_at', u.created_at,
    'provider', COALESCE(u.raw_app_meta_data->>'provider', 'email'),
    'last_sign_in_at', u.last_sign_in_at,
    'following_list_visibility', p.following_list_visibility,
    'followers_list_visibility', p.followers_list_visibility)
  FROM auth.users u JOIN public.profiles p ON p.id = u.id
  WHERE u.id = _actor;
$$;

-- Hide a private list in community_snapshot.
DO $$
DECLARE d text;
BEGIN
  d := pg_get_functiondef('public.community_snapshot'::regproc);
  IF position('follow_list_visible' in d) = 0 THEN
    d := replace(d,
      'SELECT coalesce(jsonb_agg(to_jsonb(p)),''[]'') INTO profiles_json',
      'IF _feed IN (''followers'',''followed'') AND _target IS NOT NULL AND NOT public.follow_list_visible(_actor,_target,_feed) THEN RETURN jsonb_build_object(''self'',self_json,''profiles'',''[]''::jsonb,''rooms'',''[]''::jsonb,''serverTime'',clock_timestamp(),''listHidden'',true); END IF;
SELECT coalesce(jsonb_agg(to_jsonb(p)),''[]'') INTO profiles_json');
    EXECUTE d;
  END IF;
END $$;
