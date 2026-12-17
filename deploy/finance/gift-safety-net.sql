-- Migration gift_safety_net (Dec 2026). A paid gift is refused only for a real reason (no coins,
-- LIVE over, banned, ...). Steps that only show or tidy up (the LEVEL UP record, the gift and
-- level-up presentation, PK phase housekeeping, the PK boost lookup, PK signals) can no longer
-- refuse it: a failure there is written to the service-only gift_failures log, the gift goes on,
-- and the admins get one "gift_failing" notification (at most every 30 minutes).
-- The server also reports refusals it did not expect (note_gift_failure with source 'refused').

create table if not exists public.gift_failures (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  source text not null check (source in ('refused', 'side')),
  step text not null check (char_length(step) between 1 and 60),
  code text not null default '' check (char_length(code) <= 10),
  message text not null default '' check (char_length(message) <= 500),
  sender_id uuid,
  gift_transaction_id uuid,
  alerted boolean not null default false
);
create index if not exists gift_failures_at on public.gift_failures (at);
alter table public.gift_failures enable row level security;
revoke all on public.gift_failures from public, anon, authenticated;

-- Never throws: it runs inside exception handlers of the gift itself.
create or replace function public.note_gift_failure(
  _source text, _step text, _code text, _message text, _sender uuid default null, _tx uuid default null
) returns void
language plpgsql security definer set search_path = public as $$
declare
  new_id bigint;
  n10 integer;
  transient boolean := coalesce(_code, '') in ('', '40001', '40P01', '55P03', '57014', '53300', '53400', '08000', '08003', '08006', '57P01', '57P03');
begin
  begin
    insert into public.gift_failures (source, step, code, message, sender_id, gift_transaction_id)
    values (
      case when _source = 'side' then 'side' else 'refused' end,
      left(coalesce(nullif(_step, ''), 'unknown'), 60),
      left(coalesce(_code, ''), 10),
      left(coalesce(_message, ''), 500),
      _sender, _tx
    ) returning id into new_id;
    if random() < 0.02 then
      delete from public.gift_failures where at < now() - interval '30 days';
    end if;
    -- One alert at a time, at most every 30 minutes; busy moments only when they pile up.
    if not pg_try_advisory_xact_lock(hashtextextended('kt-gift-failure-alert', 0)) then return; end if;
    if exists (select 1 from public.gift_failures where alerted and at > now() - interval '30 minutes') then return; end if;
    select count(*) into n10 from public.gift_failures where at > now() - interval '10 minutes';
    if transient and n10 < 30 then return; end if;
    update public.gift_failures set alerted = true where id = new_id;
    insert into public.notifications (user_id, kind, title, body)
    select r.user_id, 'gift_failing', 'Gift sending has a problem',
           n10 || ' · ' || left(coalesce(nullif(_step, ''), 'unknown'), 60) || ' · ' || left(coalesce(_code, ''), 10)
    from public.user_roles r where r.role = 'admin';
  exception when others then
    raise warning 'note_gift_failure: % %', sqlstate, sqlerrm;
  end;
end $$;
revoke all on function public.note_gift_failure(text, text, text, text, uuid, uuid) from public, anon, authenticated;
grant execute on function public.note_gift_failure(text, text, text, text, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.apply_gift_level()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ DECLARE old_level integer; kept integer; granted integer; resulting_level integer; resulting_total bigint; offset_coins bigint; crossed integer; BEGIN
UPDATE public.profiles SET total_coins_sent=total_coins_sent+NEW.total_coins WHERE id=NEW.sender_id RETURNING total_coins_sent,level,level_grant,level_floor,level_coins_offset INTO resulting_total,resulting_level,granted,kept,offset_coins;
IF NOT FOUND THEN RAISE EXCEPTION 'Sender profile unavailable'; END IF;
old_level:=greatest(public.level_for_coins(resulting_total-NEW.total_coins-offset_coins),granted,kept);
IF resulting_level>old_level THEN
  -- The level-up record only feeds the LEVEL UP card and history: it never refuses a paid gift.
  BEGIN
    FOR crossed IN old_level+1..resulting_level LOOP INSERT INTO public.level_up_events(user_id,gift_transaction_id,previous_level,new_level,total_coins_sent) VALUES(NEW.sender_id,NEW.id,crossed-1,crossed,resulting_total); END LOOP;
  EXCEPTION WHEN OTHERS THEN
    PERFORM public.note_gift_failure('side','level_up',SQLSTATE,SQLERRM,NEW.sender_id,NEW.id);
  END;
END IF;
RETURN NEW; END; $function$;

CREATE OR REPLACE FUNCTION public.emit_gift_event()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$ DECLARE g record; ev bigint; body jsonb; BEGIN
-- Presentation only: a failure here is logged and never refuses the gift.
BEGIN
FOR g IN SELECT n.id,n.room_id,n.battle_id,n.quantity,n.sender_id,n.recipient_id,a.name,a.art_key,a.animation_type,p.display_name,p.level,p.avatar_url,coalesce(nullif(r.display_name,''),r.username,'') AS recipient_name FROM new_rows n JOIN public.gifts a ON a.id=n.gift_id JOIN public.profiles p ON p.id=n.sender_id LEFT JOIN public.profiles r ON r.id=n.recipient_id LOOP
  body := jsonb_build_object('eventId',g.id,'senderId',g.sender_id,'senderName',g.display_name,'senderAvatar',g.avatar_url,'level',g.level,'badgeTier',public.level_badge(g.level),'giftName',g.name,'artKey',g.art_key,'animationType',g.animation_type,'quantity',g.quantity,'recipientId',g.recipient_id,'recipientName',g.recipient_name);
  INSERT INTO public.live_events(room_id,battle_id,event_type,payload) VALUES(g.room_id,g.battle_id,'gift_sent',body) RETURNING id INTO ev;
  -- The presentation itself, with its live event id so the later event pull skips it.
  PERFORM realtime.send(body || jsonb_build_object('liveEventId',ev,'createdAt',clock_timestamp()),'gift_sent','room:'||g.room_id::text,true);
END LOOP;
EXCEPTION WHEN OTHERS THEN
  PERFORM public.note_gift_failure('side','gift_event',SQLSTATE,SQLERRM,NULL,NULL);
END;
BEGIN
FOR g IN SELECT n.id,n.room_id,n.battle_id,n.sender_id,p.display_name,p.username,p.avatar_url,min(l.previous_level) AS from_level,max(l.new_level) AS to_level
  FROM new_rows n JOIN public.level_up_events l ON l.gift_transaction_id=n.id JOIN public.profiles p ON p.id=n.sender_id
  GROUP BY n.id,n.room_id,n.battle_id,n.sender_id,p.display_name,p.username,p.avatar_url LOOP
  INSERT INTO public.live_events(room_id,battle_id,event_type,payload) VALUES(g.room_id,g.battle_id,'level_up',jsonb_build_object('eventId',g.id,'userId',g.sender_id,'name',coalesce(nullif(g.display_name,''),g.username,''),'avatar',g.avatar_url,'from',g.from_level,'to',g.to_level,'fromTier',public.level_badge(g.from_level),'toTier',public.level_badge(g.to_level)));
  PERFORM realtime.send('{}'::jsonb,'gift_sent','room:'||g.room_id::text,true);
END LOOP;
EXCEPTION WHEN OTHERS THEN
  PERFORM public.note_gift_failure('side','level_up_event',SQLSTATE,SQLERRM,NULL,NULL);
END;
RETURN NULL; END; $function$;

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
