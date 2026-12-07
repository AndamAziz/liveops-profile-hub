-- Verified (blue tick) accounts, admin-granted honorary levels, faster PK tap-likes worth 5 points.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS level_grant integer NOT NULL DEFAULT 0
    CHECK (level_grant BETWEEN 0 AND 99);

-- The displayed level is the earned level, or an honorary grant when that is higher.
-- Levels above 50 can only come from a grant (earned levels stop at 50).
ALTER TABLE public.profiles ALTER COLUMN level
  SET EXPRESSION AS (greatest(public.level_for_coins(total_coins_sent), level_grant));

-- Level-up events compare like with like: the level before this gift includes the grant too.
DO $$ DECLARE d text; BEGIN
  d := pg_get_functiondef('public.apply_gift_level'::regproc);
  IF position('RETURNING total_coins_sent,level INTO resulting_total,resulting_level;' IN d) = 0 THEN
    RAISE EXCEPTION 'apply_gift_level anchor missing'; END IF;
  d := replace(d, 'old_level integer;', 'old_level integer; granted integer;');
  d := replace(d, 'RETURNING total_coins_sent,level INTO resulting_total,resulting_level;',
                  'RETURNING total_coins_sent,level,level_grant INTO resulting_total,resulting_level,granted;');
  d := replace(d, 'old_level:=public.level_for_coins(resulting_total-NEW.total_coins);',
                  'old_level:=greatest(public.level_for_coins(resulting_total-NEW.total_coins),granted);');
  EXECUTE d;
END $$;

-- Admin actions: grant / revoke the blue tick and honorary levels (audited like other actions).
DO $$ DECLARE d text; BEGIN
  d := pg_get_functiondef('public.admin_community_action'::regproc);
  IF position('ELSE RAISE EXCEPTION ''Invalid action''' IN d) = 0 THEN RAISE EXCEPTION 'admin anchor missing'; END IF;
  d := replace(d, 'ELSE RAISE EXCEPTION ''Invalid action''',
    'ELSIF _action IN (''verify_grant'',''verify_revoke'') THEN SELECT jsonb_build_object(''verified'',verified) INTO previous FROM public.profiles WHERE id=_entity FOR UPDATE; UPDATE public.profiles SET verified=(_action=''verify_grant'') WHERE id=_entity AND closed_at IS NULL RETURNING id INTO entity;
ELSIF _action=''level_grant'' THEN IF (_data->>''level'')::integer NOT BETWEEN 0 AND 99 THEN RAISE EXCEPTION ''Invalid level'' USING ERRCODE=''22023''; END IF; SELECT jsonb_build_object(''level_grant'',level_grant) INTO previous FROM public.profiles WHERE id=_entity FOR UPDATE; UPDATE public.profiles SET level_grant=(_data->>''level'')::integer WHERE id=_entity AND closed_at IS NULL RETURNING id INTO entity;
ELSE RAISE EXCEPTION ''Invalid action''');
  EXECUTE d;
END $$;

-- PK: each tap-like from a follower of the host scores 5 points; taps are accepted every 400ms.
DO $$ DECLARE d text; BEGIN
  d := pg_get_functiondef('public.room_engage'::regproc);
  IF position('score = pp.score + n * 3' IN d) = 0 OR position('interval ''800 milliseconds''' IN d) = 0 THEN
    RAISE EXCEPTION 'room_engage anchor missing'; END IF;
  d := replace(d, 'score = pp.score + n * 3', 'score = pp.score + n * 5');
  d := replace(d, 'interval ''800 milliseconds''', 'interval ''400 milliseconds''');
  EXECUTE d;
END $$;

-- Public list of verified accounts (ids only) for the blue tick next to names.
CREATE OR REPLACE FUNCTION public.verified_accounts()
RETURNS uuid[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT coalesce(array_agg(id), '{}') FROM public.profiles WHERE verified AND closed_at IS NULL;
$$;
REVOKE ALL ON FUNCTION public.verified_accounts() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verified_accounts() TO service_role;

-- The app owner's account: blue tick and the honorary top level.
UPDATE public.profiles SET verified = true, level_grant = 99
 WHERE id = (SELECT id FROM auth.users WHERE lower(email) = 'andam@outlook.com');
