-- Undo of migration host_share_at_gift (deploy/finance/host-share-at-gift.sql): the host's share of
-- mic-guest gifts moves only when the LIVE ends again. Gifts and shares already paid are never
-- changed. Both functions below are the exact definitions that were live before (md5-checked).
-- The settled_at column stays (harmless). A LIVE that is on while this runs keeps the shares it
-- already paid gift by gift: the restored settle_host_share skips a room that already has rows.

CREATE OR REPLACE FUNCTION public.process_gift(_sender_id uuid, _recipient_id uuid, _room_id uuid, _gift_id uuid, _quantity integer, _idempotency_key uuid, _battle_id uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE prior public.gift_transactions%ROWTYPE; cost bigint; total bigint; sender_wallet public.wallets%ROWTYPE; recipient_wallet public.wallets%ROWTYPE; transaction_id uuid; participant uuid; effective_battle uuid; deadline timestamptz; boosted boolean; points bigint; fee bigint; rate smallint;
BEGIN
IF _sender_id IS NULL OR _recipient_id IS NULL OR _room_id IS NULL OR _gift_id IS NULL OR _idempotency_key IS NULL OR _quantity IS NULL OR _quantity NOT BETWEEN 1 AND 100 OR _sender_id=_recipient_id THEN RAISE EXCEPTION 'Invalid gift input' USING ERRCODE='22023'; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended(_sender_id::text||_idempotency_key::text,0));
SELECT * INTO prior FROM public.gift_transactions WHERE sender_id=_sender_id AND idempotency_key=_idempotency_key;
IF FOUND THEN IF prior.recipient_id<>_recipient_id OR prior.room_id<>_room_id OR prior.gift_id<>_gift_id OR prior.quantity<>_quantity OR (_battle_id IS NOT NULL AND prior.battle_id IS DISTINCT FROM _battle_id) THEN RAISE EXCEPTION 'Idempotency key conflicts with prior request' USING ERRCODE='22023'; END IF; RETURN prior.id; END IF;
IF public.is_live_banned(_sender_id) OR public.is_live_banned(_recipient_id) THEN RAISE EXCEPTION 'User banned' USING ERRCODE='42501'; END IF;
PERFORM 1 FROM public.live_rooms r WHERE r.id=_room_id AND r.status='live' AND (r.host_id=_recipient_id OR EXISTS(SELECT 1 FROM public.live_seats s WHERE s.room_id=r.id AND s.user_id=_recipient_id AND s.status='active')) FOR SHARE OF r;
IF NOT FOUND THEN RAISE EXCEPTION 'Recipient must host an active room' USING ERRCODE='22023'; END IF;
SELECT coin_cost INTO cost FROM public.gifts WHERE id=_gift_id AND active FOR SHARE;
IF NOT FOUND THEN RAISE EXCEPTION 'Gift unavailable' USING ERRCODE='22023'; END IF; total:=cost*_quantity; rate:=coalesce((public.gift_fee_at(clock_timestamp())).commission_rate,0); fee:=(total*rate)/100;
-- PK phase housekeeping (the stage jobs do it too) never refuses a gift.
IF EXISTS(SELECT 1 FROM public.pk_battles k JOIN public.pk_participants p ON p.battle_id=k.id WHERE p.user_id=_recipient_id AND k.phase IN ('countdown','active','victory_lap')) THEN
  BEGIN
    PERFORM public.finish_pk_battle(k.id) FROM public.pk_battles k JOIN public.pk_participants p ON p.battle_id=k.id WHERE p.user_id=_recipient_id AND k.phase IN ('countdown','active','victory_lap');
  EXCEPTION WHEN OTHERS THEN
    PERFORM public.note_gift_failure('side','finish_pk',SQLSTATE,SQLERRM,_sender_id,NULL);
  END;
END IF;
SELECT k.id INTO effective_battle FROM public.pk_battles k JOIN public.pk_participants p ON p.battle_id=k.id WHERE p.user_id=_recipient_id AND p.room_id=_room_id AND k.phase='active' AND k.starts_at<=clock_timestamp() AND k.ends_at>clock_timestamp() ORDER BY k.starts_at DESC LIMIT 1;
IF _battle_id IS NOT NULL AND _battle_id IS DISTINCT FROM effective_battle THEN RAISE EXCEPTION 'Battle is not active' USING ERRCODE='22023'; END IF;
IF effective_battle IS NOT NULL THEN SELECT ends_at INTO deadline FROM public.pk_battles WHERE id=effective_battle AND phase='active' FOR SHARE;
IF NOT FOUND OR deadline<=clock_timestamp() THEN RAISE EXCEPTION 'Battle is not active' USING ERRCODE='22023'; END IF;
SELECT id INTO participant FROM public.pk_participants WHERE battle_id=effective_battle AND user_id=_recipient_id AND room_id=_room_id FOR UPDATE; END IF;
PERFORM 1 FROM public.wallets WHERE user_id IN (_sender_id,_recipient_id) ORDER BY user_id FOR UPDATE;
SELECT * INTO sender_wallet FROM public.wallets WHERE user_id=_sender_id; SELECT * INTO recipient_wallet FROM public.wallets WHERE user_id=_recipient_id;
IF sender_wallet.id IS NULL OR recipient_wallet.id IS NULL THEN RAISE EXCEPTION 'Wallet unavailable' USING ERRCODE='22023'; END IF;
IF sender_wallet.unlimited AND sender_wallet.balance<total THEN
  INSERT INTO public.wallet_ledger(wallet_id,user_id,delta,balance_after,reason) VALUES(sender_wallet.id,_sender_id,total-sender_wallet.balance,total,'owner_mint');
  UPDATE public.wallets SET balance=total,updated_at=now() WHERE id=sender_wallet.id;
  sender_wallet.balance:=total;
END IF;
IF sender_wallet.balance<total THEN RAISE EXCEPTION 'Insufficient coins' USING ERRCODE='22023'; END IF;
IF deadline IS NOT NULL AND deadline<=clock_timestamp() THEN RAISE EXCEPTION 'Battle time ended' USING ERRCODE='22023'; END IF;
INSERT INTO public.gift_transactions(sender_id,recipient_id,room_id,gift_id,battle_id,quantity,unit_coin_cost,total_coins,idempotency_key,app_fee,app_fee_rate) VALUES(_sender_id,_recipient_id,_room_id,_gift_id,effective_battle,_quantity,cost,total,_idempotency_key,fee,rate) RETURNING id INTO transaction_id;
UPDATE public.wallets SET balance=balance-total,updated_at=now() WHERE id=sender_wallet.id;
UPDATE public.wallets SET balance=balance+(total-fee),updated_at=now() WHERE id=recipient_wallet.id;
INSERT INTO public.wallet_ledger(wallet_id,user_id,gift_transaction_id,delta,balance_after,reason) VALUES(sender_wallet.id,_sender_id,transaction_id,-total,sender_wallet.balance-total,'gift_sent'),(recipient_wallet.id,_recipient_id,transaction_id,total-fee,recipient_wallet.balance+(total-fee),'gift_received');
IF participant IS NOT NULL THEN SELECT booster_enabled AND clock_timestamp() < starts_at + interval '30 seconds' INTO boosted FROM public.pk_battles WHERE id=effective_battle; points:=total;
IF boosted AND NOT EXISTS(SELECT 1 FROM public.pk_score_events WHERE battle_id=effective_battle AND user_id=_recipient_id) THEN points:=total*3; END IF;
-- The mid-match boost lookup never refuses a gift: if it fails the gift counts its normal points.
IF points=total THEN
  BEGIN
    DECLARE bi jsonb := public.pk_boost_info(effective_battle); BEGIN
      IF bi->>'multiplier' IS NOT NULL AND clock_timestamp() >= (bi->>'startsAt')::timestamptz AND clock_timestamp() < (bi->>'endsAt')::timestamptz THEN
        points := total*(bi->>'multiplier')::int;
      END IF;
    END;
  EXCEPTION WHEN OTHERS THEN
    points := total;
    PERFORM public.note_gift_failure('side','pk_boost',SQLSTATE,SQLERRM,_sender_id,transaction_id);
  END;
END IF;
PERFORM set_config('kt.quiet_ring','on',true); UPDATE public.pk_participants SET score=score+points WHERE id=participant; PERFORM set_config('kt.quiet_ring','off',true);
INSERT INTO public.pk_score_events(battle_id,participant_id,user_id,gift_transaction_id,points) VALUES(effective_battle,participant,_recipient_id,transaction_id,points);
-- Signals only (the scores are already saved): a failure never refuses the gift.
BEGIN
  PERFORM public.emit_battle_event(effective_battle,'score_updated'); PERFORM public.emit_battle_event(effective_battle,'supporters_updated');
EXCEPTION WHEN OTHERS THEN
  PERFORM public.note_gift_failure('side','battle_event',SQLSTATE,SQLERRM,_sender_id,transaction_id);
END;
END IF;
UPDATE public.room_team_members m SET score=m.score+total FROM public.room_team_matches t WHERE t.id=m.match_id AND t.room_id=_room_id AND t.phase='active' AND t.ends_at>clock_timestamp() AND m.user_id=_recipient_id;
IF FOUND THEN PERFORM realtime.send('{}'::jsonb,'changed','room:'||_room_id::text,true); END IF;
INSERT INTO public.audit_logs(actor_id,action,entity_type,entity_id,metadata) VALUES(_sender_id,'gift.sent','gift_transactions',transaction_id,jsonb_build_object('total_coins',total,'app_fee',fee,'app_fee_rate',rate)); RETURN transaction_id; END; $function$;

CREATE OR REPLACE FUNCTION public.settle_host_share(_room uuid)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE host uuid; g record; hw public.wallets%ROWTYPE; gw public.wallets%ROWTYPE;
  due bigint; took bigint; total_paid bigint := 0; share_rate int := coalesce((public.gift_fee_at(clock_timestamp())).host_guest_share_rate, 15);
BEGIN
  SELECT host_id INTO host FROM public.live_rooms WHERE id = _room AND status <> 'live';
  IF host IS NULL THEN RETURN 0; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('host-share:' || _room::text, 0));
  -- Once per LIVE: a settled room has rows (a guest whose share rounds to 0 still gets one).
  IF EXISTS (SELECT 1 FROM public.live_host_shares WHERE room_id = _room) THEN RETURN 0; END IF;
  -- Wallets in user order, as process_gift locks them, so the two never deadlock.
  PERFORM 1 FROM public.wallets
   WHERE user_id = host OR user_id IN (
     SELECT t.recipient_id FROM public.gift_transactions t
      WHERE t.room_id = _room AND t.recipient_id <> host AND t.sender_id <> host)
   ORDER BY user_id FOR UPDATE;
  SELECT * INTO hw FROM public.wallets WHERE user_id = host;
  IF hw.id IS NULL THEN RETURN 0; END IF;
  FOR g IN
    SELECT t.recipient_id AS guest, sum(t.total_coins - t.app_fee)::bigint AS coins
      FROM public.gift_transactions t
     WHERE t.room_id = _room AND t.recipient_id <> host AND t.sender_id <> host
     GROUP BY t.recipient_id ORDER BY t.recipient_id
  LOOP
    due := (g.coins * share_rate) / 100;
    took := 0;
    SELECT * INTO gw FROM public.wallets WHERE user_id = g.guest;
    IF due > 0 AND gw.id IS NOT NULL THEN
      -- The owner's unlimited wallet always pays in full (minting only the shortfall).
      IF gw.unlimited AND gw.balance < due THEN
        INSERT INTO public.wallet_ledger(wallet_id, user_id, delta, balance_after, reason)
          VALUES (gw.id, g.guest, due - gw.balance, due, 'owner_mint');
        UPDATE public.wallets SET balance = due, updated_at = now() WHERE id = gw.id;
        gw.balance := due;
      END IF;
      -- Coins a guest already spent cannot be taken back: the share is capped at the balance.
      took := least(due, gw.balance);
      IF took > 0 THEN
        UPDATE public.wallets SET balance = balance - took, updated_at = now() WHERE id = gw.id;
        UPDATE public.wallets SET balance = balance + took, updated_at = now() WHERE id = hw.id;
        hw.balance := hw.balance + took;
        INSERT INTO public.wallet_ledger(wallet_id, user_id, delta, balance_after, reason) VALUES
          (gw.id, g.guest, -took, gw.balance - took, 'host_share_paid'),
          (hw.id, host, took, hw.balance, 'host_share_received');
        INSERT INTO public.notifications(user_id, kind, title, body, actor_id)
          VALUES (g.guest, 'host_share', 'LIVE host share (' || share_rate || '%)',
            '-' || to_char(took, 'FM999,999,999,999') || ' coins · ' || share_rate || '% of '
              || to_char(g.coins, 'FM999,999,999,999') || ' coins you received (after the app''s share) went to the LIVE host · balance '
              || to_char(gw.balance - took, 'FM999,999,999,999,999'), host);
        total_paid := total_paid + took;
      END IF;
    END IF;
    INSERT INTO public.live_host_shares(room_id, host_id, guest_id, gift_coins, due, paid)
      VALUES (_room, host, g.guest, g.coins, due, took);
  END LOOP;
  IF total_paid > 0 THEN
    INSERT INTO public.notifications(user_id, kind, title, body)
      VALUES (host, 'coins_received', share_rate || '% from your mic guests',
        '+' || to_char(total_paid, 'FM999,999,999,999') || ' coins · balance '
          || to_char(hw.balance, 'FM999,999,999,999,999'));
    INSERT INTO public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
      VALUES (host, 'host_share.settled', 'live_rooms', _room, jsonb_build_object('paid', total_paid));
  END IF;
  RETURN total_paid;
END $function$;
