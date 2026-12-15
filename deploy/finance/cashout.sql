-- Cash-out (owner request, Dec 2026): coins received as gifts can be sold back to Kurd Tik.
-- Rate: 1,000,000 coins = $60 = 87,000 IQD (settings row, admin-editable). Only gift coins
-- (gift_received + host_share_received − host_share_paid) older than the hold (7 days) can be
-- cashed; spending uses bought coins first (cashable = least(balance, ready − already cashed)).
-- A request takes the coins out of the wallet at once (ledger `cashout`); a rejection or a
-- cancel gives them back (`cashout_refund`). Payment is cash for now; the admin marks it paid.
-- Coin packages for the buy page live in coin_packages (currency IQD, price_minor = whole dinars).

ALTER TABLE public.wallet_ledger DROP CONSTRAINT wallet_ledger_reason_check;
ALTER TABLE public.wallet_ledger ADD CONSTRAINT wallet_ledger_reason_check CHECK (reason = ANY (ARRAY[
  'gift_sent','gift_received','purchase','adjustment','admin_grant','owner_mint','host_share_paid',
  'host_share_received','reseller_sale','reseller_purchase','cashout','cashout_refund']));

CREATE INDEX IF NOT EXISTS wallet_ledger_user_reason_idx ON public.wallet_ledger (user_id, reason, created_at);

CREATE TABLE public.cashout_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  enabled boolean NOT NULL DEFAULT true,
  iqd_per_million integer NOT NULL DEFAULT 87000 CHECK (iqd_per_million BETWEEN 1 AND 100000000),
  usd_per_million numeric(10,2) NOT NULL DEFAULT 60 CHECK (usd_per_million > 0 AND usd_per_million <= 100000),
  min_coins bigint NOT NULL DEFAULT 250000 CHECK (min_coins BETWEEN 1 AND 1000000000),
  weekly_max_coins bigint NOT NULL DEFAULT 20000000 CHECK (weekly_max_coins BETWEEN 1 AND 100000000000),
  hold_days integer NOT NULL DEFAULT 7 CHECK (hold_days BETWEEN 0 AND 60),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES public.profiles(id)
);
INSERT INTO public.cashout_settings DEFAULT VALUES;

CREATE TABLE public.cashout_identity (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id),
  full_name text NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 80),
  checked_at timestamptz NOT NULL DEFAULT now(),
  checked_by uuid REFERENCES public.profiles(id)
);

CREATE TABLE public.cashout_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id),
  coins bigint NOT NULL CHECK (coins > 0),
  iqd bigint NOT NULL CHECK (iqd >= 0),
  usd numeric(12,2) NOT NULL CHECK (usd >= 0),
  iqd_per_million integer NOT NULL,
  usd_per_million numeric(10,2) NOT NULL,
  method text NOT NULL DEFAULT 'cash' CHECK (method IN ('cash','fastpay','zaincash','fib')),
  full_name text NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 80),
  phone text NOT NULL CHECK (phone ~ '^\+?[0-9]{7,15}$'),
  city text NOT NULL DEFAULT '' CHECK (char_length(city) <= 60),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','rejected','cancelled')),
  idempotency_key uuid NOT NULL,
  admin_note text NOT NULL DEFAULT '' CHECK (char_length(admin_note) <= 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  decided_by uuid REFERENCES public.profiles(id),
  UNIQUE (user_id, idempotency_key)
);
CREATE UNIQUE INDEX cashout_requests_one_pending ON public.cashout_requests (user_id) WHERE status = 'pending';
CREATE INDEX cashout_requests_status_idx ON public.cashout_requests (status, created_at DESC);
CREATE INDEX cashout_requests_user_idx ON public.cashout_requests (user_id, created_at DESC);

ALTER TABLE public.cashout_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cashout_identity ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cashout_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cashout_settings, public.cashout_identity, public.cashout_requests FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.cashout_settings, public.cashout_identity, public.cashout_requests TO service_role;

-- The numbers behind the wallet card and every check.
CREATE OR REPLACE FUNCTION public.cashout_numbers(_user uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE s public.cashout_settings%ROWTYPE; bal bigint; unl boolean; ready bigint; waiting bigint;
  paidout bigint; first_wait timestamptz; week bigint; cashable bigint; hold_until timestamptz; BEGIN
  SELECT * INTO s FROM public.cashout_settings;
  hold_until := now() - make_interval(days => s.hold_days);
  SELECT balance, unlimited INTO bal, unl FROM public.wallets WHERE user_id = _user;
  bal := coalesce(bal, 0);
  SELECT coalesce(sum(delta) FILTER (WHERE reason IN ('gift_received','host_share_received') AND created_at <= hold_until), 0)
       + coalesce(sum(delta) FILTER (WHERE reason = 'host_share_paid'), 0),
         coalesce(sum(delta) FILTER (WHERE reason IN ('gift_received','host_share_received') AND created_at > hold_until), 0),
         min(created_at) FILTER (WHERE reason IN ('gift_received','host_share_received') AND created_at > hold_until)
    INTO ready, waiting, first_wait
    FROM public.wallet_ledger WHERE user_id = _user AND reason IN ('gift_received','host_share_received','host_share_paid');
  SELECT coalesce(sum(coins), 0), coalesce(sum(coins) FILTER (WHERE created_at > now() - interval '7 days'), 0)
    INTO paidout, week FROM public.cashout_requests WHERE user_id = _user AND status IN ('pending','paid');
  cashable := greatest(0, least(bal, ready - paidout));
  IF coalesce(unl, false) THEN cashable := 0; END IF;
  RETURN jsonb_build_object(
    'balance', bal, 'unlimited', coalesce(unl, false),
    'cashable', cashable,
    'waiting', greatest(0, least(bal - cashable, waiting)),
    'next_ready_at', CASE WHEN waiting > 0 THEN first_wait + make_interval(days => s.hold_days) END,
    'week_used', week,
    'week_left', greatest(0, s.weekly_max_coins - week));
END $$;

CREATE OR REPLACE FUNCTION public.cashout_settings_json()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT jsonb_build_object('enabled', enabled, 'iqd_per_million', iqd_per_million,
    'usd_per_million', usd_per_million, 'min_coins', min_coins, 'weekly_max_coins', weekly_max_coins,
    'hold_days', hold_days) FROM public.cashout_settings $$;

CREATE OR REPLACE FUNCTION public.cashout_request_json(r public.cashout_requests)
RETURNS jsonb LANGUAGE sql STABLE SET search_path TO 'public' AS $$
  SELECT jsonb_build_object('id', r.id, 'coins', r.coins, 'iqd', r.iqd, 'usd', r.usd, 'method', r.method,
    'status', r.status, 'created_at', r.created_at, 'decided_at', r.decided_at, 'note', r.admin_note) $$;

-- The person's own cash-out page.
CREATE OR REPLACE FUNCTION public.cashout_status(_actor uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE idn public.cashout_identity%ROWTYPE; last public.cashout_requests%ROWTYPE; BEGIN
  IF _actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501'; END IF;
  SELECT * INTO idn FROM public.cashout_identity WHERE user_id = _actor;
  SELECT * INTO last FROM public.cashout_requests WHERE user_id = _actor ORDER BY created_at DESC LIMIT 1;
  RETURN jsonb_build_object(
    'settings', public.cashout_settings_json(),
    'numbers', public.cashout_numbers(_actor),
    'verified', idn.user_id IS NOT NULL,
    'contact', CASE WHEN last.id IS NOT NULL THEN jsonb_build_object('full_name', last.full_name, 'phone', last.phone, 'city', last.city) END,
    'requests', coalesce((SELECT jsonb_agg(public.cashout_request_json(r) ORDER BY r.created_at DESC)
      FROM (SELECT * FROM public.cashout_requests WHERE user_id = _actor ORDER BY created_at DESC LIMIT 20) r), '[]'::jsonb));
END $$;

CREATE OR REPLACE FUNCTION public.cashout_request(_actor uuid, _coins bigint, _full_name text, _phone text,
  _city text, _key uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE s public.cashout_settings%ROWTYPE; w public.wallets%ROWTYPE; n jsonb; prior public.cashout_requests%ROWTYPE;
  r public.cashout_requests%ROWTYPE; who public.profiles%ROWTYPE; nm text := btrim(coalesce(_full_name, ''));
  ph text := regexp_replace(coalesce(_phone, ''), '[\s\-()]', '', 'g'); a uuid; BEGIN
  IF _actor IS NULL OR _key IS NULL THEN RAISE EXCEPTION 'Invalid request' USING ERRCODE = '22023'; END IF;
  SELECT * INTO who FROM public.profiles WHERE id = _actor AND closed_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account unavailable' USING ERRCODE = '42501'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('cashout:' || _actor::text, 0));
  SELECT * INTO prior FROM public.cashout_requests WHERE user_id = _actor AND idempotency_key = _key;
  IF FOUND THEN
    IF prior.coins <> _coins THEN RAISE EXCEPTION 'Idempotency key reused' USING ERRCODE = '23505'; END IF;
    RETURN public.cashout_request_json(prior) || jsonb_build_object('repeated', true);
  END IF;
  SELECT * INTO s FROM public.cashout_settings;
  IF NOT s.enabled THEN RAISE EXCEPTION 'Cash out is paused' USING ERRCODE = '22023'; END IF;
  IF char_length(nm) NOT BETWEEN 2 AND 80 THEN RAISE EXCEPTION 'Name required' USING ERRCODE = '22023'; END IF;
  IF ph !~ '^\+?[0-9]{7,15}$' THEN RAISE EXCEPTION 'Phone required' USING ERRCODE = '22023'; END IF;
  IF char_length(btrim(coalesce(_city, ''))) > 60 THEN RAISE EXCEPTION 'Invalid city' USING ERRCODE = '22023'; END IF;
  IF _coins IS NULL OR _coins < s.min_coins THEN RAISE EXCEPTION 'Below the minimum' USING ERRCODE = '22023'; END IF;
  IF EXISTS (SELECT 1 FROM public.cashout_requests WHERE user_id = _actor AND status = 'pending') THEN
    RAISE EXCEPTION 'A request is already waiting' USING ERRCODE = '22023'; END IF;
  SELECT * INTO w FROM public.wallets WHERE user_id = _actor FOR UPDATE;
  IF NOT FOUND OR w.unlimited THEN RAISE EXCEPTION 'Wallet unavailable' USING ERRCODE = '22023'; END IF;
  n := public.cashout_numbers(_actor);
  IF _coins > (n->>'cashable')::bigint THEN RAISE EXCEPTION 'Not enough gift coins' USING ERRCODE = '22023'; END IF;
  IF _coins > (n->>'week_left')::bigint THEN RAISE EXCEPTION 'Weekly limit reached' USING ERRCODE = '22023'; END IF;
  UPDATE public.wallets SET balance = balance - _coins, updated_at = now() WHERE id = w.id;
  INSERT INTO public.wallet_ledger(wallet_id, user_id, delta, balance_after, reason)
    VALUES (w.id, _actor, -_coins, w.balance - _coins, 'cashout');
  INSERT INTO public.cashout_requests(user_id, coins, iqd, usd, iqd_per_million, usd_per_million, full_name, phone, city, idempotency_key)
    VALUES (_actor, _coins, floor(_coins::numeric * s.iqd_per_million / 1000000), floor(_coins::numeric * s.usd_per_million / 10000) / 100,
      s.iqd_per_million, s.usd_per_million, nm, ph, btrim(coalesce(_city, '')), _key)
    RETURNING * INTO r;
  FOR a IN SELECT ur.user_id FROM public.user_roles ur WHERE ur.role = 'admin' LOOP
    INSERT INTO public.notifications(user_id, kind, title, body, actor_id)
      VALUES (a, 'cashout_request', 'Cash-out request',
        to_char(r.coins, 'FM999,999,999,999') || ' coins · ' || to_char(r.iqd, 'FM999,999,999,999') || ' IQD', _actor);
  END LOOP;
  INSERT INTO public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
    VALUES (_actor, 'cashout.request', 'cashout_requests', r.id, jsonb_build_object('coins', r.coins, 'iqd', r.iqd, 'usd', r.usd,
      'balance', w.balance - _coins));
  RETURN public.cashout_request_json(r) || jsonb_build_object('repeated', false, 'balance', w.balance - _coins);
END $$;

-- Gives the coins back (cancel by the person, or reject by an admin), inside the caller's transaction.
CREATE OR REPLACE FUNCTION public.cashout_refund(_r public.cashout_requests)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE w public.wallets%ROWTYPE; BEGIN
  SELECT * INTO w FROM public.wallets WHERE user_id = _r.user_id FOR UPDATE;
  UPDATE public.wallets SET balance = balance + _r.coins, updated_at = now() WHERE id = w.id;
  INSERT INTO public.wallet_ledger(wallet_id, user_id, delta, balance_after, reason)
    VALUES (w.id, _r.user_id, _r.coins, w.balance + _r.coins, 'cashout_refund');
  RETURN w.balance + _r.coins;
END $$;

CREATE OR REPLACE FUNCTION public.cashout_cancel(_actor uuid, _id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r public.cashout_requests%ROWTYPE; bal bigint; BEGIN
  SELECT * INTO r FROM public.cashout_requests WHERE id = _id AND user_id = _actor FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request not found' USING ERRCODE = 'P0002'; END IF;
  IF r.status <> 'pending' THEN RAISE EXCEPTION 'Request already decided' USING ERRCODE = '22023'; END IF;
  bal := public.cashout_refund(r);
  UPDATE public.cashout_requests SET status = 'cancelled', decided_at = now(), decided_by = _actor WHERE id = r.id RETURNING * INTO r;
  INSERT INTO public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
    VALUES (_actor, 'cashout.cancel', 'cashout_requests', r.id, jsonb_build_object('coins', r.coins, 'balance', bal));
  RETURN public.cashout_request_json(r) || jsonb_build_object('balance', bal);
END $$;

-- Admin: requests with the person, their checked identity and where their gift coins came from.
CREATE OR REPLACE FUNCTION public.admin_cashout_requests(_actor uuid, _status text DEFAULT 'pending')
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public.has_role(_actor, 'admin') THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE = '42501'; END IF;
  RETURN coalesce((SELECT jsonb_agg(x ORDER BY (x->>'created_at')::timestamptz DESC) FROM (
    SELECT public.cashout_request_json(r) || jsonb_build_object(
      'user', jsonb_build_object('id', p.id, 'username', p.username, 'name', coalesce(nullif(p.display_name, ''), p.username),
        'avatar_url', p.avatar_url),
      'full_name', r.full_name, 'phone', r.phone, 'city', r.city,
      'verified', i.user_id IS NOT NULL, 'verified_name', i.full_name,
      'paid_before', (SELECT count(*) FROM public.cashout_requests o WHERE o.user_id = r.user_id AND o.status = 'paid'),
      'senders', coalesce((SELECT jsonb_agg(jsonb_build_object('username', sp.username,
            'coins', g.coins,
            'bought', (SELECT coalesce(sum(delta), 0) FROM public.wallet_ledger l WHERE l.user_id = g.sender_id AND l.reason IN ('reseller_purchase','purchase')),
            'granted', (SELECT coalesce(sum(delta), 0) FROM public.wallet_ledger l WHERE l.user_id = g.sender_id AND l.reason IN ('admin_grant','owner_mint','adjustment')))
          ORDER BY g.coins DESC)
        FROM (SELECT sender_id, sum(total_coins - app_fee) coins FROM public.gift_transactions
              WHERE recipient_id = r.user_id AND created_at > now() - interval '30 days'
              GROUP BY sender_id ORDER BY 2 DESC LIMIT 5) g
        JOIN public.profiles sp ON sp.id = g.sender_id), '[]'::jsonb)) x
    FROM public.cashout_requests r
    JOIN public.profiles p ON p.id = r.user_id
    LEFT JOIN public.cashout_identity i ON i.user_id = r.user_id
    WHERE (_status = 'all' OR r.status = _status)
    ORDER BY r.created_at DESC LIMIT 100) q), '[]'::jsonb);
END $$;

CREATE OR REPLACE FUNCTION public.admin_cashout_decide(_actor uuid, _id uuid, _paid boolean, _note text DEFAULT '',
  _id_checked boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r public.cashout_requests%ROWTYPE; bal bigint; BEGIN
  IF NOT public.has_role(_actor, 'admin') THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE = '42501'; END IF;
  IF char_length(coalesce(_note, '')) > 300 THEN RAISE EXCEPTION 'Note too long' USING ERRCODE = '22023'; END IF;
  SELECT * INTO r FROM public.cashout_requests WHERE id = _id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request not found' USING ERRCODE = 'P0002'; END IF;
  IF r.status <> 'pending' THEN RAISE EXCEPTION 'Request already decided' USING ERRCODE = '22023'; END IF;
  IF _paid THEN
    IF NOT EXISTS (SELECT 1 FROM public.cashout_identity WHERE user_id = r.user_id) THEN
      IF NOT coalesce(_id_checked, false) THEN RAISE EXCEPTION 'Check the ID first' USING ERRCODE = '22023'; END IF;
      INSERT INTO public.cashout_identity(user_id, full_name, checked_by) VALUES (r.user_id, r.full_name, _actor);
    END IF;
    UPDATE public.cashout_requests SET status = 'paid', decided_at = now(), decided_by = _actor, admin_note = coalesce(_note, '')
      WHERE id = r.id RETURNING * INTO r;
    INSERT INTO public.notifications(user_id, kind, title, body, actor_id)
      VALUES (r.user_id, 'cashout_paid', 'Cash-out paid',
        to_char(r.iqd, 'FM999,999,999,999') || ' IQD · ' || to_char(r.coins, 'FM999,999,999,999') || ' coins', NULL);
  ELSE
    bal := public.cashout_refund(r);
    UPDATE public.cashout_requests SET status = 'rejected', decided_at = now(), decided_by = _actor, admin_note = coalesce(_note, '')
      WHERE id = r.id RETURNING * INTO r;
    INSERT INTO public.notifications(user_id, kind, title, body, actor_id)
      VALUES (r.user_id, 'cashout_rejected', 'Cash-out declined',
        '+' || to_char(r.coins, 'FM999,999,999,999') || ' coins back · balance ' || to_char(bal, 'FM999,999,999,999,999')
        || CASE WHEN coalesce(_note, '') <> '' THEN ' · ' || _note ELSE '' END, NULL);
  END IF;
  INSERT INTO public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
    VALUES (_actor, CASE WHEN _paid THEN 'cashout.paid' ELSE 'cashout.rejected' END, 'cashout_requests', r.id,
      jsonb_build_object('user_id', r.user_id, 'coins', r.coins, 'iqd', r.iqd, 'note', coalesce(_note, ''), 'id_checked', coalesce(_id_checked, false)));
  RETURN public.cashout_request_json(r);
END $$;

CREATE OR REPLACE FUNCTION public.admin_cashout_settings(_actor uuid, _enabled boolean DEFAULT NULL,
  _iqd_per_million integer DEFAULT NULL, _usd_per_million numeric DEFAULT NULL, _min_coins bigint DEFAULT NULL,
  _weekly_max_coins bigint DEFAULT NULL, _hold_days integer DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE before jsonb; BEGIN
  IF NOT public.has_role(_actor, 'admin') THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE = '42501'; END IF;
  before := public.cashout_settings_json();
  IF num_nonnulls(_enabled, _iqd_per_million, _usd_per_million, _min_coins, _weekly_max_coins, _hold_days) > 0 THEN
    UPDATE public.cashout_settings SET
      enabled = coalesce(_enabled, enabled), iqd_per_million = coalesce(_iqd_per_million, iqd_per_million),
      usd_per_million = coalesce(_usd_per_million, usd_per_million), min_coins = coalesce(_min_coins, min_coins),
      weekly_max_coins = coalesce(_weekly_max_coins, weekly_max_coins), hold_days = coalesce(_hold_days, hold_days),
      updated_at = now(), updated_by = _actor;
    INSERT INTO public.audit_logs(actor_id, action, entity_type, metadata)
      VALUES (_actor, 'cashout.settings', 'cashout_settings', jsonb_build_object('before', before, 'after', public.cashout_settings_json()));
  END IF;
  RETURN public.cashout_settings_json();
END $$;

-- Coin packages for the buy page (public prices, active ones only).
CREATE OR REPLACE FUNCTION public.coin_package_list()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'coins', coins, 'price', price_minor,
    'currency', currency) ORDER BY coins), '[]'::jsonb) FROM public.coin_packages WHERE active $$;

INSERT INTO public.coin_packages(name, coins, price_minor, currency, active) VALUES
  ('10K', 10000, 1500, 'IQD', true), ('50K', 50000, 7500, 'IQD', true), ('100K', 100000, 15000, 'IQD', true),
  ('250K', 250000, 37000, 'IQD', true), ('500K', 500000, 73000, 'IQD', true), ('1M', 1000000, 145000, 'IQD', true),
  ('5M', 5000000, 700000, 'IQD', true), ('10M', 10000000, 1350000, 'IQD', true);

DO $$ DECLARE f text; BEGIN
  FOREACH f IN ARRAY ARRAY['cashout_numbers(uuid)','cashout_settings_json()','cashout_request_json(public.cashout_requests)',
    'cashout_status(uuid)','cashout_request(uuid,bigint,text,text,text,uuid)','cashout_refund(public.cashout_requests)',
    'cashout_cancel(uuid,uuid)','admin_cashout_requests(uuid,text)','admin_cashout_decide(uuid,uuid,boolean,text,boolean)',
    'admin_cashout_settings(uuid,boolean,integer,numeric,bigint,bigint,integer)','coin_package_list()'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', f);
  END LOOP;
END $$;

-- Later (migration cashout_coming_soon): closed while people test with free coins. People see
-- "Coming soon"; cashout_status adds `admin` (additive) so the owner still sees the real pages.
-- Open it from Admin -> Cash out ("Cash out is open") or: update public.cashout_settings set enabled = true;
UPDATE public.cashout_settings SET enabled = false, updated_at = now();
CREATE OR REPLACE FUNCTION public.cashout_status(_actor uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE idn public.cashout_identity%ROWTYPE; last public.cashout_requests%ROWTYPE; BEGIN
  IF _actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501'; END IF;
  SELECT * INTO idn FROM public.cashout_identity WHERE user_id = _actor;
  SELECT * INTO last FROM public.cashout_requests WHERE user_id = _actor ORDER BY created_at DESC LIMIT 1;
  RETURN jsonb_build_object(
    'settings', public.cashout_settings_json(),
    'numbers', public.cashout_numbers(_actor),
    'verified', idn.user_id IS NOT NULL,
    'admin', public.has_role(_actor, 'admin'),
    'contact', CASE WHEN last.id IS NOT NULL THEN jsonb_build_object('full_name', last.full_name, 'phone', last.phone, 'city', last.city) END,
    'requests', coalesce((SELECT jsonb_agg(public.cashout_request_json(r) ORDER BY r.created_at DESC)
      FROM (SELECT * FROM public.cashout_requests WHERE user_id = _actor ORDER BY created_at DESC LIMIT 20) r), '[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.cashout_status(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cashout_status(uuid) TO service_role;
