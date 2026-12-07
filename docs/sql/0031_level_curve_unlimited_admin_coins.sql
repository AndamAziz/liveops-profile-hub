-- Harder automatic levels, unlimited coins for the app owner, admin coin grants by username.

-- 1) Level L now needs 50 · (L − 1)³ lifetime coins sent (level 2 = 50, 11 = 50k, 50 ≈ 5.9M).
CREATE OR REPLACE FUNCTION public.level_for_coins(coins bigint)
RETURNS integer LANGUAGE sql IMMUTABLE STRICT SET search_path TO 'public' AS $$
  SELECT least(50, greatest(1, floor(cbrt(greatest(coins, 0)::double precision / 50) + 1e-9)::integer + 1));
$$;
-- Re-setting the expression rewrites every stored level with the new curve.
ALTER TABLE public.profiles ALTER COLUMN level
  SET EXPRESSION AS (greatest(public.level_for_coins(total_coins_sent), level_grant));

-- 2) Ledger reasons for admin grants and the owner's automatic top-ups.
ALTER TABLE public.wallet_ledger DROP CONSTRAINT IF EXISTS wallet_ledger_reason_check;
ALTER TABLE public.wallet_ledger ADD CONSTRAINT wallet_ledger_reason_check
  CHECK (reason = ANY (ARRAY['gift_sent','gift_received','purchase','adjustment','admin_grant','owner_mint']));

-- 3) Unlimited wallets never run out: before a gift, the shortfall is minted into the wallet
--    as its own ledger row ('owner_mint'), so every coin received elsewhere stays traceable.
ALTER TABLE public.wallets ADD COLUMN IF NOT EXISTS unlimited boolean NOT NULL DEFAULT false;
REVOKE UPDATE (unlimited) ON public.wallets FROM authenticated, anon;

DO $$ DECLARE d text; a text := 'IF sender_wallet.balance<total THEN RAISE EXCEPTION ''Insufficient coins'''; BEGIN
  d := pg_get_functiondef('public.process_gift'::regproc);
  IF position(a IN d) = 0 THEN RAISE EXCEPTION 'process_gift anchor missing'; END IF;
  d := replace(d, a,
    'IF sender_wallet.unlimited AND sender_wallet.balance<total THEN
  INSERT INTO public.wallet_ledger(wallet_id,user_id,delta,balance_after,reason) VALUES(sender_wallet.id,_sender_id,total-sender_wallet.balance,total,''owner_mint'');
  UPDATE public.wallets SET balance=total,updated_at=now() WHERE id=sender_wallet.id;
  sender_wallet.balance:=total;
END IF;
' || a);
  EXECUTE d;
END $$;

-- 4) Admin coin grant: add coins to a member's balance by username (ledger + audit, retry-safe).
CREATE OR REPLACE FUNCTION public.admin_grant_coins(_actor uuid, _username text, _amount bigint, _key uuid, _note text DEFAULT '')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE target public.profiles%ROWTYPE; w public.wallets%ROWTYPE; prior jsonb; BEGIN
  IF NOT public.has_role(_actor, 'admin') THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE = '42501'; END IF;
  IF _amount IS NULL OR _amount NOT BETWEEN 1 AND 1000000000 OR _key IS NULL OR char_length(coalesce(_note, '')) > 200 THEN
    RAISE EXCEPTION 'Invalid amount' USING ERRCODE = '22023'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('coins.grant:' || _key::text, 0));
  SELECT metadata INTO prior FROM public.audit_logs WHERE action = 'coins.grant' AND metadata->>'key' = _key::text LIMIT 1;
  IF FOUND THEN RETURN prior || jsonb_build_object('repeated', true); END IF;
  SELECT * INTO target FROM public.profiles
   WHERE username = lower(btrim(ltrim(btrim(coalesce(_username, '')), '@'))) AND closed_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'User not found' USING ERRCODE = 'P0002'; END IF;
  SELECT * INTO w FROM public.wallets WHERE user_id = target.id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Wallet unavailable' USING ERRCODE = '22023'; END IF;
  UPDATE public.wallets SET balance = balance + _amount, updated_at = now() WHERE id = w.id;
  INSERT INTO public.wallet_ledger(wallet_id, user_id, delta, balance_after, reason)
    VALUES (w.id, target.id, _amount, w.balance + _amount, 'admin_grant');
  prior := jsonb_build_object('key', _key, 'user_id', target.id, 'username', target.username,
    'name', target.display_name, 'amount', _amount, 'balance', w.balance + _amount, 'note', coalesce(_note, ''));
  INSERT INTO public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
    VALUES (_actor, 'coins.grant', 'wallets', w.id, prior);
  RETURN prior;
END $$;
REVOKE ALL ON FUNCTION public.admin_grant_coins(uuid, text, bigint, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_grant_coins(uuid, text, bigint, uuid, text) TO service_role;

-- 5) The app owner's wallet is unlimited.
UPDATE public.wallets SET unlimited = true
 WHERE user_id = (SELECT id FROM auth.users WHERE lower(email) = 'andam@outlook.com');
