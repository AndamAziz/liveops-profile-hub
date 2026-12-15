-- Levels up to 69 and blue tick requests (applied as Supabase migration levels_69_verify_requests).
-- Earned levels now go to 69: going from k to k+1 costs rate·k² coins, rate 600/1200/2400/4800/9600
-- per ten-level band up to 50, then 28800 (51–60) and 86400 (61–69). Level 69 = 4,048,122,600 coins.
-- Levels 70+ stay honorary, owner only. Someone at level 69 may ask for the blue tick; the owner
-- approves it (admin_decide_verification → audited admin_community_action verify_grant).

CREATE OR REPLACE FUNCTION public.level_threshold(level integer)
 RETURNS bigint LANGUAGE sql IMMUTABLE STRICT SET search_path TO 'public'
AS $function$
  SELECT coalesce(sum((CASE WHEN k <= 10 THEN 600 WHEN k <= 20 THEN 1200 WHEN k <= 30 THEN 2400
    WHEN k <= 40 THEN 4800 WHEN k <= 50 THEN 9600 WHEN k <= 60 THEN 28800 ELSE 86400 END)::bigint * k * k), 0)::bigint
    FROM generate_series(1, least(greatest(level, 1), 69) - 1) k;
$function$;

CREATE OR REPLACE FUNCTION public.level_for_coins(coins bigint)
 RETURNS integer LANGUAGE sql IMMUTABLE STRICT SET search_path TO 'public'
AS $function$
  SELECT 1 + count(*)::integer FROM generate_series(2, 69) l WHERE public.level_threshold(l) <= greatest(coins, 0);
$function$;

-- profiles.level is a stored generated column: touch the rows whose earned level changes.
UPDATE public.profiles SET total_coins_sent = total_coins_sent
 WHERE total_coins_sent >= public.level_threshold(51);

-- Honorary grants: 0–69 for anyone, 70+ (the golden crown) only for the owner's admin account.
CREATE OR REPLACE FUNCTION public.admin_community_action(_actor uuid, _action text, _entity uuid DEFAULT NULL::uuid, _data jsonb DEFAULT '{}'::jsonb)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$ DECLARE entity uuid; previous jsonb; BEGIN
IF NOT public.has_role(_actor,'admin') THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE='42501'; END IF;
IF _action='report_status' THEN IF _data->>'status' NOT IN ('open','reviewed','resolved','dismissed') THEN RAISE EXCEPTION 'Invalid report status' USING ERRCODE='22023'; END IF; SELECT to_jsonb(r) INTO previous FROM public.reports r WHERE id=_entity FOR UPDATE; UPDATE public.reports SET status=_data->>'status' WHERE id=_entity RETURNING id INTO entity;
ELSIF _action='package_save' THEN IF (_data->>'coins')::bigint NOT BETWEEN 1 AND 1000000000 OR (_data->>'price_minor')::bigint NOT BETWEEN 1 AND 1000000000 OR char_length(_data->>'name') NOT BETWEEN 1 AND 80 OR (_data->>'currency') !~ '^[A-Z]{3}$' THEN RAISE EXCEPTION 'Invalid package' USING ERRCODE='22023'; END IF; IF _entity IS NULL THEN INSERT INTO public.coin_packages(name,coins,price_minor,currency,active) VALUES(_data->>'name',(_data->>'coins')::bigint,(_data->>'price_minor')::bigint,_data->>'currency',(_data->>'active')::boolean) RETURNING id INTO entity; ELSE SELECT to_jsonb(p) INTO previous FROM public.coin_packages p WHERE id=_entity FOR UPDATE; UPDATE public.coin_packages SET name=_data->>'name',coins=(_data->>'coins')::bigint,price_minor=(_data->>'price_minor')::bigint,currency=_data->>'currency',active=(_data->>'active')::boolean WHERE id=_entity RETURNING id INTO entity; END IF;
ELSIF _action IN ('host_grant','host_revoke') THEN IF public.has_role(_entity,'admin') THEN RAISE EXCEPTION 'Admin cannot host' USING ERRCODE='42501'; END IF; IF _action='host_grant' THEN INSERT INTO public.user_roles(user_id,role) VALUES(_entity,'host') ON CONFLICT(user_id,role) DO NOTHING; ELSE DELETE FROM public.user_roles WHERE user_id=_entity AND role='host'; END IF; entity:=_entity;
ELSIF _action IN ('verify_grant','verify_revoke') THEN SELECT jsonb_build_object('verified',verified) INTO previous FROM public.profiles WHERE id=_entity FOR UPDATE; UPDATE public.profiles SET verified=(_action='verify_grant') WHERE id=_entity AND closed_at IS NULL RETURNING id INTO entity;
ELSIF _action='level_grant' THEN IF (_data->>'level')::integer NOT BETWEEN 0 AND 99 THEN RAISE EXCEPTION 'Invalid level' USING ERRCODE='22023'; END IF; IF (_data->>'level')::integer > 69 AND NOT public.has_role(_entity,'admin') THEN RAISE EXCEPTION 'Levels above 69 are reserved for the owner' USING ERRCODE='42501'; END IF; SELECT jsonb_build_object('level_grant',level_grant) INTO previous FROM public.profiles WHERE id=_entity FOR UPDATE; UPDATE public.profiles SET level_grant=(_data->>'level')::integer WHERE id=_entity AND closed_at IS NULL RETURNING id INTO entity;
ELSE RAISE EXCEPTION 'Invalid action' USING ERRCODE='22023'; END IF;
IF entity IS NULL THEN RAISE EXCEPTION 'Record unavailable' USING ERRCODE='22023'; END IF;
INSERT INTO public.audit_logs(actor_id,action,entity_type,entity_id,metadata) VALUES(_actor,_action,'community_admin',entity,jsonb_build_object('before',previous,'after',_data)); RETURN entity; END; $function$;

-- Blue tick requests (service-only).
CREATE TABLE IF NOT EXISTS public.verify_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  level integer NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  decided_by uuid
);
CREATE UNIQUE INDEX IF NOT EXISTS verify_requests_one_pending ON public.verify_requests(user_id) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS verify_requests_status_created ON public.verify_requests(status, created_at DESC);
ALTER TABLE public.verify_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.verify_requests FROM anon, authenticated;

-- The caller's own state: verified, level, the last request.
CREATE OR REPLACE FUNCTION public.my_verify_request(_actor uuid)
 RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT jsonb_build_object(
    'verified', p.verified,
    'level', p.level,
    'request', (SELECT jsonb_build_object('id', r.id, 'status', r.status, 'created_at', r.created_at, 'decided_at', r.decided_at)
                  FROM public.verify_requests r WHERE r.user_id = p.id ORDER BY r.created_at DESC LIMIT 1))
  FROM public.profiles p WHERE p.id = _actor AND p.closed_at IS NULL;
$function$;

-- Ask for the blue tick: level 69 or higher, not verified yet, one open request at a time.
CREATE OR REPLACE FUNCTION public.request_verification(_actor uuid)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$ DECLARE p record; open_id uuid; last_rejected timestamptz; new_id uuid; BEGIN
  SELECT id, level, verified, username, display_name INTO p FROM public.profiles WHERE id = _actor AND closed_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account unavailable' USING ERRCODE = '42501'; END IF;
  IF p.verified THEN RAISE EXCEPTION 'Already verified' USING ERRCODE = '22023'; END IF;
  IF p.level < 69 THEN RAISE EXCEPTION 'Level 69 required' USING ERRCODE = '42501'; END IF;
  SELECT id INTO open_id FROM public.verify_requests WHERE user_id = _actor AND status = 'pending';
  IF open_id IS NOT NULL THEN RETURN public.my_verify_request(_actor); END IF;
  SELECT max(decided_at) INTO last_rejected FROM public.verify_requests WHERE user_id = _actor AND status = 'rejected';
  IF last_rejected > now() - interval '24 hours' THEN RAISE EXCEPTION 'Try again later' USING ERRCODE = '22023'; END IF;
  INSERT INTO public.verify_requests(user_id, level) VALUES (_actor, p.level) RETURNING id INTO new_id;
  -- Tell every admin (the owner).
  INSERT INTO public.notifications(user_id, kind, title, body, actor_id)
    SELECT r.user_id, 'verify_request', 'Blue tick request', 'Level ' || p.level || ' · @' || coalesce(p.username, ''), _actor
      FROM public.user_roles r WHERE r.role = 'admin';
  INSERT INTO public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
    VALUES (_actor, 'verify.request', 'verify_request', new_id, jsonb_build_object('level', p.level));
  RETURN public.my_verify_request(_actor);
END $function$;

-- Admin list: open requests first, then the latest decisions.
CREATE OR REPLACE FUNCTION public.admin_verify_requests(_actor uuid)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$ BEGIN
  IF NOT public.has_role(_actor, 'admin') THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE = '42501'; END IF;
  RETURN coalesce((SELECT jsonb_agg(x ORDER BY (x->>'status') <> 'pending', x->>'created_at' DESC) FROM (
    SELECT jsonb_build_object('id', r.id, 'user_id', r.user_id, 'status', r.status, 'level', p.level,
      'requested_level', r.level, 'created_at', r.created_at, 'decided_at', r.decided_at,
      'username', p.username, 'name', p.display_name, 'avatar_url', p.avatar_url, 'verified', p.verified,
      'total_coins_sent', p.total_coins_sent) x
    FROM public.verify_requests r JOIN public.profiles p ON p.id = r.user_id
    WHERE r.status = 'pending' OR r.decided_at > now() - interval '30 days'
    ORDER BY r.created_at DESC LIMIT 100) s), '[]'::jsonb);
END $function$;

-- Approve (blue tick through the audited admin action) or reject; the person is notified.
CREATE OR REPLACE FUNCTION public.admin_decide_verification(_actor uuid, _request uuid, _approve boolean)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$ DECLARE r record; BEGIN
  IF NOT public.has_role(_actor, 'admin') THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE = '42501'; END IF;
  SELECT * INTO r FROM public.verify_requests WHERE id = _request FOR UPDATE;
  IF NOT FOUND OR r.status <> 'pending' THEN RAISE EXCEPTION 'Request unavailable' USING ERRCODE = '22023'; END IF;
  IF _approve THEN PERFORM public.admin_community_action(_actor, 'verify_grant', r.user_id, '{}'::jsonb); END IF;
  UPDATE public.verify_requests SET status = CASE WHEN _approve THEN 'approved' ELSE 'rejected' END,
    decided_at = now(), decided_by = _actor WHERE id = _request;
  INSERT INTO public.notifications(user_id, kind, title, body, actor_id)
    VALUES (r.user_id, CASE WHEN _approve THEN 'verify_approved' ELSE 'verify_rejected' END,
      CASE WHEN _approve THEN 'Blue tick approved' ELSE 'Blue tick request declined' END,
      CASE WHEN _approve THEN 'Your blue tick request was approved' ELSE 'Your blue tick request was declined' END, NULL);
  INSERT INTO public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
    VALUES (_actor, CASE WHEN _approve THEN 'verify.approve' ELSE 'verify.reject' END, 'verify_request', _request,
      jsonb_build_object('user_id', r.user_id));
  RETURN jsonb_build_object('id', _request, 'status', CASE WHEN _approve THEN 'approved' ELSE 'rejected' END);
END $function$;

REVOKE ALL ON FUNCTION public.my_verify_request(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.request_verification(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_verify_requests(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_decide_verification(uuid, uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.my_verify_request(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.request_verification(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_verify_requests(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_decide_verification(uuid, uuid, boolean) TO service_role;

-- Follow-up (migration levels_69_start_from_50): coins sent before levels 51–69 existed count only
-- up to level 50, so nobody jumped up; only coins sent from now on raise someone past 50.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS level_coins_offset bigint NOT NULL DEFAULT 0;
UPDATE public.profiles SET level_coins_offset = total_coins_sent - public.level_threshold(50)
 WHERE total_coins_sent > public.level_threshold(50);
ALTER TABLE public.profiles ALTER COLUMN level SET EXPRESSION AS
  (GREATEST(public.level_for_coins(total_coins_sent - level_coins_offset), level_grant, level_floor));
-- apply_gift_level subtracts level_coins_offset too; community_snapshot's `self` adds
-- level_coins = total_coins_sent - level_coins_offset (additive).

-- Follow-up (migration levels_51_69_much_harder): the owner asked for far higher costs. The step
-- out of k costs rate·k² with rate 9600 up to k=49, 192000 for k=50–59 and 576000 for k=60–68:
-- 50→51 = 480,000,000; level 51 = 735,441,000; level 61 = 8,047,761,000; level 69 = 27,242,385,000.
-- Level 50's total (255,441,000) is unchanged, so level_coins_offset still holds.
