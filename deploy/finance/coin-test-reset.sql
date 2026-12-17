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

-- The end of the free test coins: every normal wallet of an open account becomes exactly the
-- starter gift (owner's choice: no coins were ever sold for real money, reseller transfers
-- included, so resellers and their customers are reset too). Only unlimited wallets are left
-- alone. Everyone with an account gets the Founder badge. Wallets are locked in user order,
-- like gifts, so a gift at that moment never deadlocks.
CREATE OR REPLACE FUNCTION public.run_coin_reset()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r public.coin_resets%ROWTYPE; w record; n int := 0; removed bigint := 0; founders int; BEGIN
  SELECT * INTO r FROM public.coin_resets WHERE done_at IS NULL AND run_at <= now() ORDER BY run_at LIMIT 1 FOR UPDATE SKIP LOCKED;
  IF NOT FOUND THEN RETURN NULL; END IF;
  FOR w IN
    SELECT wl.* FROM public.wallets wl JOIN public.profiles p ON p.id = wl.user_id
     WHERE p.closed_at IS NULL AND NOT coalesce(wl.unlimited, false)
     ORDER BY wl.user_id FOR UPDATE OF wl
  LOOP
    IF r.starter <> w.balance THEN
      UPDATE public.wallets SET balance = r.starter, updated_at = now() WHERE id = w.id;
      INSERT INTO public.wallet_ledger(wallet_id, user_id, delta, balance_after, reason)
        VALUES (w.id, w.user_id, r.starter - w.balance, r.starter, 'test_reset');
      removed := removed + (w.balance - r.starter);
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

-- Last-day reminder (migration coin_reset_last_day): at 19:00 Baghdad on 22 Dec (16:00 UTC), five
-- hours before the reset, every open account gets a second `coin_reset_soon` notice with body
-- 'last_day' ("Test coins end tonight at 12 (Erbil time)"; push and Inbox read the body). It runs
-- once: it sends nothing outside the 8 hours before run_at or when already sent, and unschedules
-- its own job.
CREATE OR REPLACE FUNCTION public.coin_reset_last_day()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r record; n integer := 0;
BEGIN
  SELECT * INTO r FROM public.coin_resets WHERE done_at IS NULL ORDER BY run_at LIMIT 1;
  IF r.id IS NOT NULL AND now() >= r.run_at - interval '8 hours' AND now() < r.run_at
     AND NOT EXISTS (SELECT 1 FROM public.notifications WHERE kind = 'coin_reset_soon' AND body = 'last_day'
                     AND created_at > r.run_at - interval '1 day') THEN
    INSERT INTO public.notifications(user_id, kind, title, body)
    SELECT p.id, 'coin_reset_soon', 'Test coins end tonight', 'last_day'
    FROM public.profiles p WHERE p.closed_at IS NULL;
    GET DIAGNOSTICS n = ROW_COUNT;
  END IF;
  IF r.id IS NULL OR now() >= r.run_at - interval '8 hours' THEN
    BEGIN PERFORM cron.unschedule('kt-coin-last-day'); EXCEPTION WHEN OTHERS THEN NULL; END;
  END IF;
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.coin_reset_last_day() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.coin_reset_last_day() TO service_role;
SELECT cron.schedule('kt-coin-last-day', '0 16 22 12 *', 'SELECT public.coin_reset_last_day()');
