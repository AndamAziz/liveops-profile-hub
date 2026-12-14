-- Coin resellers (reference copy of the Supabase migration `coin_resellers`).
-- A reseller only moves coins they already own to a customer; they can never mint
-- (only the owner's unlimited wallet mints its own shortfall, as process_gift does).
-- Every transfer is one append-only row plus two ledger rows, so wallets keep
-- equalling their ledger sums.

ALTER TABLE public.wallet_ledger DROP CONSTRAINT wallet_ledger_reason_check;
ALTER TABLE public.wallet_ledger ADD CONSTRAINT wallet_ledger_reason_check CHECK (reason = ANY (ARRAY[
  'gift_sent','gift_received','purchase','adjustment','admin_grant','owner_mint',
  'host_share_paid','host_share_received','reseller_sale','reseller_purchase']));

CREATE TABLE public.resellers (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id),
  active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.resellers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.resellers FROM public, anon, authenticated;
GRANT ALL ON public.resellers TO service_role;

CREATE TABLE public.reseller_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reseller_id uuid NOT NULL REFERENCES public.profiles(id),
  customer_id uuid NOT NULL REFERENCES public.profiles(id),
  amount bigint NOT NULL CHECK (amount > 0),
  idempotency_key uuid NOT NULL,
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (reseller_id <> customer_id),
  UNIQUE (reseller_id, idempotency_key)
);
CREATE INDEX reseller_transfers_reseller_time ON public.reseller_transfers(reseller_id, created_at DESC);
CREATE INDEX reseller_transfers_customer_time ON public.reseller_transfers(customer_id, created_at DESC);
ALTER TABLE public.reseller_transfers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.reseller_transfers FROM public, anon, authenticated;
GRANT ALL ON public.reseller_transfers TO service_role;
CREATE TRIGGER reseller_transfers_append_only BEFORE UPDATE OR DELETE ON public.reseller_transfers
  FOR EACH ROW EXECUTE FUNCTION public.reject_history_mutation();

CREATE OR REPLACE FUNCTION public.is_reseller(_user uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.resellers r JOIN public.profiles p ON p.id = r.user_id
    WHERE r.user_id = _user AND r.active AND p.closed_at IS NULL)
$$;

CREATE OR REPLACE FUNCTION public.reseller_person(_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT jsonb_build_object('id', p.id, 'username', p.username, 'name', p.display_name,
    'avatar_url', p.avatar_url, 'verified', p.verified,
    'level', greatest(p.level, coalesce(p.level_grant, 0), coalesce(p.level_floor, 0)))
  FROM public.profiles p WHERE p.id = _id
$$;

-- Find a customer by username (with or without "@"); null when nobody matches.
CREATE OR REPLACE FUNCTION public.reseller_customer(_actor uuid, _username text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE c uuid; BEGIN
  IF NOT public.is_reseller(_actor) THEN RAISE EXCEPTION 'Reseller required' USING ERRCODE = '42501'; END IF;
  SELECT id INTO c FROM public.profiles
   WHERE username = lower(btrim(ltrim(btrim(coalesce(_username, '')), '@'))) AND closed_at IS NULL;
  IF c IS NULL THEN RETURN NULL; END IF;
  RETURN public.reseller_person(c) || jsonb_build_object('self', c = _actor);
END $$;

CREATE OR REPLACE FUNCTION public.reseller_transfer(_actor uuid, _username text, _amount bigint, _key uuid, _note text DEFAULT '')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE cust public.profiles%ROWTYPE; rw public.wallets%ROWTYPE; cw public.wallets%ROWTYPE;
  prior public.reseller_transfers%ROWTYPE; t public.reseller_transfers%ROWTYPE; who text; BEGIN
  IF NOT public.is_reseller(_actor) THEN RAISE EXCEPTION 'Reseller required' USING ERRCODE = '42501'; END IF;
  IF _amount IS NULL OR _amount NOT BETWEEN 1 AND 100000000 OR _key IS NULL OR char_length(coalesce(_note, '')) > 200 THEN
    RAISE EXCEPTION 'Invalid amount' USING ERRCODE = '22023'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('reseller:' || _actor::text || ':' || _key::text, 0));
  SELECT * INTO cust FROM public.profiles
   WHERE username = lower(btrim(ltrim(btrim(coalesce(_username, '')), '@'))) AND closed_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'User not found' USING ERRCODE = 'P0002'; END IF;
  SELECT * INTO prior FROM public.reseller_transfers WHERE reseller_id = _actor AND idempotency_key = _key;
  IF FOUND THEN
    IF prior.customer_id <> cust.id OR prior.amount <> _amount THEN
      RAISE EXCEPTION 'Idempotency key reused' USING ERRCODE = '23505'; END IF;
    SELECT * INTO rw FROM public.wallets WHERE user_id = _actor;
    SELECT * INTO cw FROM public.wallets WHERE user_id = cust.id;
    RETURN jsonb_build_object('id', prior.id, 'amount', prior.amount, 'customer', public.reseller_person(cust.id),
      'balance', rw.balance, 'customer_balance', cw.balance, 'created_at', prior.created_at, 'repeated', true);
  END IF;
  IF cust.id = _actor THEN RAISE EXCEPTION 'You cannot send coins to yourself' USING ERRCODE = '22023'; END IF;
  PERFORM 1 FROM public.wallets WHERE user_id IN (_actor, cust.id) ORDER BY user_id FOR UPDATE;
  SELECT * INTO rw FROM public.wallets WHERE user_id = _actor;
  SELECT * INTO cw FROM public.wallets WHERE user_id = cust.id;
  IF rw.id IS NULL OR cw.id IS NULL THEN RAISE EXCEPTION 'Wallet unavailable' USING ERRCODE = '22023'; END IF;
  IF rw.unlimited AND rw.balance < _amount THEN
    INSERT INTO public.wallet_ledger(wallet_id, user_id, delta, balance_after, reason)
      VALUES (rw.id, _actor, _amount - rw.balance, _amount, 'owner_mint');
    UPDATE public.wallets SET balance = _amount, updated_at = now() WHERE id = rw.id;
    rw.balance := _amount;
  END IF;
  IF rw.balance < _amount THEN RAISE EXCEPTION 'Not enough coins' USING ERRCODE = '22023'; END IF;
  UPDATE public.wallets SET balance = balance - _amount, updated_at = now() WHERE id = rw.id;
  UPDATE public.wallets SET balance = balance + _amount, updated_at = now() WHERE id = cw.id;
  INSERT INTO public.wallet_ledger(wallet_id, user_id, delta, balance_after, reason) VALUES
    (rw.id, _actor, -_amount, rw.balance - _amount, 'reseller_sale'),
    (cw.id, cust.id, _amount, cw.balance + _amount, 'reseller_purchase');
  INSERT INTO public.reseller_transfers(reseller_id, customer_id, amount, idempotency_key, note)
    VALUES (_actor, cust.id, _amount, _key, coalesce(_note, '')) RETURNING * INTO t;
  SELECT username INTO who FROM public.profiles WHERE id = _actor;
  INSERT INTO public.notifications(user_id, kind, title, body, actor_id)
    VALUES (cust.id, 'coins_received', 'Coins from a reseller',
      '+' || to_char(_amount, 'FM999,999,999,999') || ' coins · balance ' || to_char(cw.balance + _amount, 'FM999,999,999,999,999'),
      _actor);
  INSERT INTO public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
    VALUES (_actor, 'reseller.transfer', 'reseller_transfers', t.id, jsonb_build_object('reseller', who,
      'customer_id', cust.id, 'customer', cust.username, 'amount', _amount, 'key', _key,
      'reseller_balance', rw.balance - _amount, 'customer_balance', cw.balance + _amount));
  RETURN jsonb_build_object('id', t.id, 'amount', _amount, 'customer', public.reseller_person(cust.id),
    'balance', rw.balance - _amount, 'customer_balance', cw.balance + _amount, 'created_at', t.created_at, 'repeated', false);
END $$;

CREATE OR REPLACE FUNCTION public.reseller_dashboard(_actor uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE w public.wallets%ROWTYPE; day_start timestamptz := date_trunc('day', now()); BEGIN
  IF NOT public.is_reseller(_actor) THEN RAISE EXCEPTION 'Reseller required' USING ERRCODE = '42501'; END IF;
  SELECT * INTO w FROM public.wallets WHERE user_id = _actor;
  RETURN jsonb_build_object(
    'balance', coalesce(w.balance, 0), 'unlimited', coalesce(w.unlimited, false),
    'today', (SELECT jsonb_build_object('count', count(*), 'coins', coalesce(sum(amount), 0), 'customers', count(DISTINCT customer_id))
       FROM public.reseller_transfers WHERE reseller_id = _actor AND created_at >= day_start),
    'total', (SELECT jsonb_build_object('count', count(*), 'coins', coalesce(sum(amount), 0), 'customers', count(DISTINCT customer_id))
       FROM public.reseller_transfers WHERE reseller_id = _actor),
    'recent', coalesce((SELECT jsonb_agg(jsonb_build_object('id', x.id, 'amount', x.amount, 'note', x.note,
        'created_at', x.created_at, 'customer', public.reseller_person(x.customer_id)) ORDER BY x.created_at DESC)
       FROM (SELECT * FROM public.reseller_transfers WHERE reseller_id = _actor ORDER BY created_at DESC LIMIT 30) x), '[]'::jsonb));
END $$;

-- Active resellers anyone signed in may buy from (public profile fields only).
CREATE OR REPLACE FUNCTION public.reseller_list(_actor uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT jsonb_build_object('me', public.is_reseller(_actor), 'resellers', coalesce(jsonb_agg(public.reseller_person(r.user_id) ORDER BY r.created_at), '[]'::jsonb))
  FROM public.resellers r JOIN public.profiles p ON p.id = r.user_id
  WHERE r.active AND p.closed_at IS NULL
    AND NOT EXISTS (SELECT 1 FROM public.user_blocks b WHERE (b.blocker_id = _actor AND b.blocked_id = r.user_id) OR (b.blocker_id = r.user_id AND b.blocked_id = _actor))
$$;

CREATE OR REPLACE FUNCTION public.admin_set_reseller(_actor uuid, _username text, _active boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE target public.profiles%ROWTYPE; BEGIN
  IF NOT public.has_role(_actor, 'admin') THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE = '42501'; END IF;
  SELECT * INTO target FROM public.profiles
   WHERE username = lower(btrim(ltrim(btrim(coalesce(_username, '')), '@'))) AND closed_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'User not found' USING ERRCODE = 'P0002'; END IF;
  INSERT INTO public.resellers(user_id, active, created_by) VALUES (target.id, coalesce(_active, false), _actor)
    ON CONFLICT (user_id) DO UPDATE SET active = excluded.active, updated_at = now();
  INSERT INTO public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
    VALUES (_actor, 'reseller.set', 'profiles', target.id, jsonb_build_object('username', target.username, 'active', coalesce(_active, false)));
  RETURN public.reseller_person(target.id) || jsonb_build_object('active', coalesce(_active, false));
END $$;

CREATE OR REPLACE FUNCTION public.admin_resellers(_actor uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public.has_role(_actor, 'admin') THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE = '42501'; END IF;
  RETURN coalesce((SELECT jsonb_agg(public.reseller_person(r.user_id) || jsonb_build_object(
      'active', r.active, 'since', r.created_at,
      'balance', coalesce(w.balance, 0), 'unlimited', coalesce(w.unlimited, false),
      'sales', (SELECT count(*) FROM public.reseller_transfers t WHERE t.reseller_id = r.user_id),
      'coins', (SELECT coalesce(sum(amount), 0) FROM public.reseller_transfers t WHERE t.reseller_id = r.user_id),
      'today', (SELECT coalesce(sum(amount), 0) FROM public.reseller_transfers t WHERE t.reseller_id = r.user_id AND t.created_at >= date_trunc('day', now())))
    ORDER BY r.active DESC, r.created_at)
    FROM public.resellers r LEFT JOIN public.wallets w ON w.user_id = r.user_id), '[]'::jsonb);
END $$;

DO $$ DECLARE f text; BEGIN
  FOREACH f IN ARRAY ARRAY['is_reseller(uuid)','reseller_person(uuid)','reseller_customer(uuid,text)',
    'reseller_transfer(uuid,text,bigint,uuid,text)','reseller_dashboard(uuid)','reseller_list(uuid)',
    'admin_set_reseller(uuid,text,boolean)','admin_resellers(uuid)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM public, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', f);
  END LOOP;
END $$;

-- Make @kurdtik the first reseller (run as the owner).
SELECT public.admin_set_reseller('ea778dc2-4235-4a6b-8434-a2e54aa930d5', 'kurdtik', true);
