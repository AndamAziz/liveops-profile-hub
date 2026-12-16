ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS founder boolean NOT NULL DEFAULT false;

ALTER TABLE public.wallet_ledger DROP CONSTRAINT wallet_ledger_reason_check;
ALTER TABLE public.wallet_ledger ADD CONSTRAINT wallet_ledger_reason_check CHECK (reason = ANY (ARRAY['gift_sent','gift_received','purchase','adjustment','admin_grant','owner_mint','host_share_paid','host_share_received','reseller_sale','reseller_purchase','cashout','cashout_refund','test_reset']::text[]));

CREATE TABLE IF NOT EXISTS public.coin_resets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_at timestamptz NOT NULL,
  starter bigint NOT NULL DEFAULT 10000 CHECK (starter >= 0),
  done_at timestamptz,
  stats jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.coin_resets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.coin_resets FROM anon, authenticated;

-- The end of the free test coins: every normal wallet keeps only coins bought from a reseller
-- (never more than its balance) plus the starter gift. Unlimited wallets and active resellers
-- (their coins are stock for sale) are left alone. Everyone with an account gets the Founder
-- badge. Wallets are locked in user order, like gifts, so a gift at that moment never deadlocks.
CREATE OR REPLACE FUNCTION public.run_coin_reset()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r public.coin_resets%ROWTYPE; w record; kept bigint; nb bigint; n int := 0; removed bigint := 0; founders int; BEGIN
  SELECT * INTO r FROM public.coin_resets WHERE done_at IS NULL AND run_at <= now() ORDER BY run_at LIMIT 1 FOR UPDATE SKIP LOCKED;
  IF NOT FOUND THEN RETURN NULL; END IF;
  FOR w IN
    SELECT wl.* FROM public.wallets wl JOIN public.profiles p ON p.id = wl.user_id
     WHERE p.closed_at IS NULL AND NOT coalesce(wl.unlimited, false)
       AND NOT EXISTS (SELECT 1 FROM public.resellers rs WHERE rs.user_id = wl.user_id AND rs.active)
     ORDER BY wl.user_id FOR UPDATE OF wl
  LOOP
    SELECT least(w.balance, coalesce(sum(delta), 0)) INTO kept FROM public.wallet_ledger
     WHERE user_id = w.user_id AND reason = 'reseller_purchase';
    nb := greatest(kept, 0) + r.starter;
    IF nb <> w.balance THEN
      UPDATE public.wallets SET balance = nb, updated_at = now() WHERE id = w.id;
      INSERT INTO public.wallet_ledger(wallet_id, user_id, delta, balance_after, reason)
        VALUES (w.id, w.user_id, nb - w.balance, nb, 'test_reset');
      removed := removed + (w.balance - nb);
    END IF;
    n := n + 1;
  END LOOP;
  UPDATE public.profiles SET founder = true WHERE closed_at IS NULL AND created_at <= r.run_at AND NOT founder;
  GET DIAGNOSTICS founders = ROW_COUNT;
  INSERT INTO public.notifications(user_id, kind, title, body)
    SELECT p.id, 'coin_reset_done', 'قۆناغی تاقیکردنەوە کۆتایی هات',
           '+' || to_char(r.starter, 'FM999,999,999,999') || ' coins · balance ' || to_char(wl.balance, 'FM999,999,999,999,999')
      FROM public.profiles p JOIN public.wallets wl ON wl.user_id = p.id
     WHERE p.closed_at IS NULL;
  UPDATE public.coin_resets SET done_at = now(),
    stats = jsonb_build_object('wallets', n, 'removed', removed, 'founders', founders) WHERE id = r.id;
  INSERT INTO public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
    VALUES (NULL, 'coins.test_reset', 'coin_resets', r.id, jsonb_build_object('wallets', n, 'removed', removed, 'starter', r.starter));
  BEGIN PERFORM cron.unschedule('kt-coin-reset'); EXCEPTION WHEN OTHERS THEN NULL; END;
  RETURN jsonb_build_object('wallets', n, 'removed', removed, 'founders', founders);
END $$;
REVOKE ALL ON FUNCTION public.run_coin_reset() FROM PUBLIC, anon, authenticated;

-- Public presentation, like verified_accounts: ids that carry the Founder badge.
CREATE OR REPLACE FUNCTION public.founder_accounts()
RETURNS uuid[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT coalesce(array_agg(id), '{}') FROM public.profiles WHERE founder AND closed_at IS NULL $$;
REVOKE ALL ON FUNCTION public.founder_accounts() FROM PUBLIC, anon, authenticated;

-- Coins from before the test reset never count for cash out (they were free test coins).
CREATE OR REPLACE FUNCTION public.cashout_numbers(_user uuid)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE s public.cashout_settings%ROWTYPE; bal bigint; unl boolean; ready bigint; waiting bigint;
  paidout bigint; first_wait timestamptz; week bigint; cashable bigint; hold_until timestamptz; since timestamptz; BEGIN
  SELECT * INTO s FROM public.cashout_settings;
  hold_until := now() - make_interval(days => s.hold_days);
  SELECT coalesce(max(run_at), '-infinity'::timestamptz) INTO since FROM public.coin_resets WHERE done_at IS NOT NULL;
  SELECT balance, unlimited INTO bal, unl FROM public.wallets WHERE user_id = _user;
  bal := coalesce(bal, 0);
  SELECT coalesce(sum(delta) FILTER (WHERE reason IN ('gift_received','host_share_received') AND created_at <= hold_until), 0)
       + coalesce(sum(delta) FILTER (WHERE reason = 'host_share_paid'), 0),
         coalesce(sum(delta) FILTER (WHERE reason IN ('gift_received','host_share_received') AND created_at > hold_until), 0),
         min(created_at) FILTER (WHERE reason IN ('gift_received','host_share_received') AND created_at > hold_until)
    INTO ready, waiting, first_wait
    FROM public.wallet_ledger WHERE user_id = _user AND reason IN ('gift_received','host_share_received','host_share_paid') AND created_at > since;
  SELECT coalesce(sum(coins), 0), coalesce(sum(coins) FILTER (WHERE created_at > now() - interval '7 days'), 0)
    INTO paidout, week FROM public.cashout_requests WHERE user_id = _user AND status IN ('pending','paid') AND created_at > since;
  cashable := greatest(0, least(bal, ready - paidout));
  IF coalesce(unl, false) THEN cashable := 0; END IF;
  RETURN jsonb_build_object(
    'balance', bal, 'unlimited', coalesce(unl, false),
    'cashable', cashable,
    'waiting', greatest(0, least(bal - cashable, waiting)),
    'next_ready_at', CASE WHEN waiting > 0 THEN first_wait + make_interval(days => s.hold_days) END,
    'week_used', week,
    'week_left', greatest(0, s.weekly_max_coins - week));
END $function$;

-- The reset is due 23 Dec 2026 00:00 Baghdad time (21:00 UTC on the 22nd); move it by updating run_at.
INSERT INTO public.coin_resets(run_at, starter) VALUES ('2026-12-22 21:00:00+00', 10000);
SELECT cron.schedule('kt-coin-reset', '*/5 * * * *', 'SELECT public.run_coin_reset()');
