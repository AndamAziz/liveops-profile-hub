-- Rollback for the gift commission change (25% -> 30%, applied 2026-12-14 07:24:25 UTC,
-- Supabase migration gift_fee_rate_30_configurable). Gifts already sent are never changed:
-- each keeps the fee it was charged; only gifts sent after the rollback use the restored rate.

-- A. QUICK ROLLBACK (recommended): back to 25% from this moment, nothing else changes.
--    (Same as Admin -> Analytics -> "App share for new gifts" = 25.)
insert into public.gift_fee_rates (commission_rate, host_guest_share_rate, effective_at, note)
values (25, 15, clock_timestamp(), 'Rollback to 25%');

-- B. FULL CODE ROLLBACK (only if the configurable rate itself must go): turns the current
--    functions back to a fixed 25% (and a fixed 15% host share). Run A's effect is included (fixed 25%). The gift_fee_rates table and the
--    app_fee_rate column are kept, because gifts sent at 30% must keep their recorded rate.
do $m$
declare src text; dst text;
begin
  src := pg_get_functiondef('public.process_gift(uuid,uuid,uuid,uuid,integer,uuid,uuid)'::regprocedure);
  dst := replace(src, 'points bigint; fee bigint; rate smallint;', 'points bigint; fee bigint;');
  dst := replace(dst, 'rate:=coalesce((public.gift_fee_at(clock_timestamp())).commission_rate,0); fee:=(total*rate)/100;',
    'fee:=(total*25)/100;');
  -- Since host_share_at_gift (17 Dec 2026) process_gift also reads the host's share rate.
  dst := replace(dst, 'share_rate:=coalesce((public.gift_fee_at(clock_timestamp())).host_guest_share_rate,15);', 'share_rate:=15;');
  dst := replace(dst, 'idempotency_key,app_fee,app_fee_rate) VALUES', 'idempotency_key,app_fee) VALUES');
  dst := replace(dst, '_idempotency_key,fee,rate) RETURNING', '_idempotency_key,fee) RETURNING');
  dst := replace(dst, '''app_fee'',fee,''app_fee_rate'',rate))', '''app_fee'',fee))');
  if position('gift_fee_at' in dst) > 0 or position('fee:=(total*25)/100;' in dst) = 0 then
    raise exception 'process_gift: unexpected source';
  end if;
  execute dst;
  src := pg_get_functiondef('public.settle_host_share(uuid)'::regprocedure);
  dst := replace(src,
    'total_paid bigint := 0; share_rate int := coalesce((public.gift_fee_at(clock_timestamp())).host_guest_share_rate, 15);',
    'total_paid bigint := 0;');
  dst := replace(dst, 'due := (g.coins * share_rate) / 100;', 'due := (g.coins * 15) / 100;');
  dst := replace(dst, '''LIVE host share ('' || share_rate || ''%)''', '''LIVE host share (15%)''');
  dst := replace(dst, ''' coins · '' || share_rate || ''% of ''', ''' coins · 15% of ''');
  dst := replace(dst, '(after the app''''s share)', '(after the app''''s 25%)');
  dst := replace(dst, 'share_rate || ''% from your mic guests''', '''15% from your mic guests''');
  if position('share_rate' in dst) > 0 then raise exception 'settle_host_share: unexpected source'; end if;
  execute dst;
  src := pg_get_functiondef('public.app_revenue_report(uuid,integer)'::regprocedure);
  dst := replace(src, '''rate'', coalesce((public.gift_fee_at(clock_timestamp())).commission_rate, 0),', '''rate'', 25,');
  if dst = src then raise exception 'app_revenue_report: unexpected source'; end if;
  execute dst;
end $m$;
-- live_room_report keeps its additive app_fee_rate (it reads each gift's own rate).
-- admin_set_gift_fee would no longer have any effect after B; drop it with:
--   drop function public.admin_set_gift_fee(uuid, integer);
notify pgrst, 'reload schema';
