CREATE OR REPLACE FUNCTION public.process_gift(_sender_id uuid,_recipient_id uuid,_room_id uuid,_gift_id uuid,_quantity integer,_idempotency_key uuid,_battle_id uuid DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE prior public.gift_transactions%ROWTYPE; cost bigint; total bigint; sender_wallet public.wallets%ROWTYPE; recipient_wallet public.wallets%ROWTYPE; transaction_id uuid; participant uuid; effective_battle uuid; deadline timestamptz;
BEGIN
IF _sender_id IS NULL OR _recipient_id IS NULL OR _room_id IS NULL OR _gift_id IS NULL OR _idempotency_key IS NULL OR _quantity IS NULL OR _quantity NOT BETWEEN 1 AND 100 OR _sender_id=_recipient_id THEN RAISE EXCEPTION 'Invalid gift input' USING ERRCODE='22023'; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended(_sender_id::text||_idempotency_key::text,0));
SELECT * INTO prior FROM public.gift_transactions WHERE sender_id=_sender_id AND idempotency_key=_idempotency_key;
IF FOUND THEN
IF prior.recipient_id<>_recipient_id OR prior.room_id<>_room_id OR prior.gift_id<>_gift_id OR prior.quantity<>_quantity OR (_battle_id IS NOT NULL AND prior.battle_id IS DISTINCT FROM _battle_id) THEN RAISE EXCEPTION 'Idempotency key conflicts with prior request' USING ERRCODE='22023'; END IF; RETURN prior.id; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended('pk-create',0));
IF public.is_live_banned(_sender_id) OR public.is_live_banned(_recipient_id) THEN RAISE EXCEPTION 'User banned' USING ERRCODE='42501'; END IF;
PERFORM 1 FROM public.live_rooms WHERE id=_room_id AND host_id=_recipient_id AND status='live' FOR SHARE;
IF NOT FOUND THEN RAISE EXCEPTION 'Recipient must host an active room' USING ERRCODE='22023'; END IF;
SELECT coin_cost INTO cost FROM public.gifts WHERE id=_gift_id AND active FOR SHARE;
IF NOT FOUND THEN RAISE EXCEPTION 'Gift unavailable' USING ERRCODE='22023'; END IF; total:=cost*_quantity;
SELECT k.id INTO effective_battle FROM public.pk_battles k JOIN public.pk_participants p ON p.battle_id=k.id WHERE p.user_id=_recipient_id AND p.room_id=_room_id AND k.status='active' AND k.starts_at<=clock_timestamp() AND k.ends_at>clock_timestamp() ORDER BY k.starts_at DESC LIMIT 1;
IF _battle_id IS NOT NULL AND _battle_id IS DISTINCT FROM effective_battle THEN RAISE EXCEPTION 'Battle is not active' USING ERRCODE='22023'; END IF;
IF effective_battle IS NOT NULL THEN
 SELECT ends_at INTO deadline FROM public.pk_battles WHERE id=effective_battle AND status='active' FOR UPDATE;
 IF NOT FOUND OR deadline<=clock_timestamp() THEN RAISE EXCEPTION 'Battle is not active' USING ERRCODE='22023'; END IF;
 SELECT id INTO participant FROM public.pk_participants WHERE battle_id=effective_battle AND user_id=_recipient_id AND room_id=_room_id FOR UPDATE;
END IF;
PERFORM 1 FROM public.wallets WHERE user_id IN (_sender_id,_recipient_id) ORDER BY user_id FOR UPDATE;
SELECT * INTO sender_wallet FROM public.wallets WHERE user_id=_sender_id; SELECT * INTO recipient_wallet FROM public.wallets WHERE user_id=_recipient_id;
IF sender_wallet.id IS NULL OR recipient_wallet.id IS NULL THEN RAISE EXCEPTION 'Wallet unavailable' USING ERRCODE='22023'; END IF;
IF sender_wallet.balance<total THEN RAISE EXCEPTION 'Insufficient coins' USING ERRCODE='22023'; END IF;
IF deadline IS NOT NULL AND deadline<=clock_timestamp() THEN RAISE EXCEPTION 'Battle time ended' USING ERRCODE='22023'; END IF;
INSERT INTO public.gift_transactions(sender_id,recipient_id,room_id,gift_id,battle_id,quantity,unit_coin_cost,total_coins,idempotency_key) VALUES(_sender_id,_recipient_id,_room_id,_gift_id,effective_battle,_quantity,cost,total,_idempotency_key) RETURNING id INTO transaction_id;
UPDATE public.wallets SET balance=balance-total,updated_at=now() WHERE id=sender_wallet.id;
UPDATE public.wallets SET balance=balance+total,updated_at=now() WHERE id=recipient_wallet.id;
INSERT INTO public.wallet_ledger(wallet_id,user_id,gift_transaction_id,delta,balance_after,reason) VALUES(sender_wallet.id,_sender_id,transaction_id,-total,sender_wallet.balance-total,'gift_sent'),(recipient_wallet.id,_recipient_id,transaction_id,total,recipient_wallet.balance+total,'gift_received');
IF participant IS NOT NULL THEN UPDATE public.pk_participants SET score=score+total WHERE id=participant; INSERT INTO public.pk_score_events(battle_id,participant_id,user_id,gift_transaction_id,points) VALUES(effective_battle,participant,_recipient_id,transaction_id,total); END IF;
INSERT INTO public.audit_logs(actor_id,action,entity_type,entity_id,metadata) VALUES(_sender_id,'gift.sent','gift_transactions',transaction_id,jsonb_build_object('total_coins',total)); RETURN transaction_id; END; $$;
REVOKE ALL ON FUNCTION public.process_gift(uuid,uuid,uuid,uuid,integer,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.process_gift(uuid,uuid,uuid,uuid,integer,uuid,uuid) TO service_role;