-- Applied to Supabase dotovfwpbwjtddbokjua as migration gift_fee_rate_30_configurable
-- on 2026-12-14 07:24:25 UTC (reference copy; the rollback is in gift-fee-rollback.sql).
-- KURD TIK: app gift commission 25% -> 30% (receiver 70%), configurable, history kept.
-- 1. Rate history, service-only. The row in force is the latest effective_at <= the gift's time.
create table public.gift_fee_rates (
  id bigint generated always as identity primary key,
  commission_rate smallint not null check (commission_rate between 0 and 50),
  host_guest_share_rate smallint not null check (host_guest_share_rate between 0 and 50),
  effective_at timestamptz not null,
  created_by uuid references public.profiles(id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);
create index gift_fee_rates_effective on public.gift_fee_rates (effective_at desc, id desc);
alter table public.gift_fee_rates enable row level security;
revoke all on public.gift_fee_rates from public, anon, authenticated;
grant all on public.gift_fee_rates to service_role;
insert into public.gift_fee_rates (commission_rate, host_guest_share_rate, effective_at, note) values
  (0, 15, '-infinity', 'Before the app share: these gifts keep app_fee 0'),
  (25, 15, '2026-12-12 05:32:50.965807+00', 'App share 25% (time of the first gift with a fee)'),
  (30, 15, now(), 'App share 30%, receiver 70%: approved by the owner');

-- 2. Each new gift stores the rate it used. gift_transactions is append-only, so older rows keep
--    null and their rate is the gift_fee_rates row in force at their created_at (0 or 25).
alter table public.gift_transactions
  add column app_fee_rate smallint check (app_fee_rate is null or app_fee_rate between 0 and 50);

create function public.gift_fee_at(_at timestamptz) returns public.gift_fee_rates
  language sql stable security definer set search_path to 'public' as $f$
  select * from public.gift_fee_rates where effective_at <= _at order by effective_at desc, id desc limit 1
$f$;
revoke all on function public.gift_fee_at(timestamptz) from public, anon, authenticated;
grant execute on function public.gift_fee_at(timestamptz) to service_role;

-- 3. Admin setting (admin-checked, audited); takes effect at once, never touches older gifts.
create function public.admin_set_gift_fee(_actor uuid, _commission integer) returns jsonb
  language plpgsql security definer set search_path to 'public' as $f$
declare cur public.gift_fee_rates; begin
  if not public.has_role(_actor, 'admin') then raise exception 'Admin required' using errcode = '42501'; end if;
  if _commission is null or _commission not between 0 and 50 then raise exception 'Invalid rate' using errcode = '22023'; end if;
  cur := public.gift_fee_at(clock_timestamp());
  insert into public.gift_fee_rates (commission_rate, host_guest_share_rate, effective_at, created_by, note)
    values (_commission, coalesce(cur.host_guest_share_rate, 15), clock_timestamp(), _actor, 'Set by an admin');
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    values (_actor, 'gift_fee.set', 'gift_fee_rates', null,
            jsonb_build_object('from', cur.commission_rate, 'to', _commission));
  return jsonb_build_object('rate', _commission);
end $f$;
revoke all on function public.admin_set_gift_fee(uuid, integer) from public, anon, authenticated;
grant execute on function public.admin_set_gift_fee(uuid, integer) to service_role;

-- 4. Rewrite only the rate lines of the existing functions (every other line stays byte for byte).
do $m$
declare src text; dst text;
  procedure_edit constant text := '';
begin
  -- process_gift
  src := pg_get_functiondef('public.process_gift(uuid,uuid,uuid,uuid,integer,uuid,uuid)'::regprocedure);
  dst := replace(src, 'points bigint; fee bigint;', 'points bigint; fee bigint; rate smallint;');
  dst := replace(dst, 'fee:=(total*25)/100;',
    'rate:=coalesce((public.gift_fee_at(clock_timestamp())).commission_rate,0); fee:=(total*rate)/100;');
  dst := replace(dst, 'idempotency_key,app_fee) VALUES', 'idempotency_key,app_fee,app_fee_rate) VALUES');
  dst := replace(dst, '_idempotency_key,fee) RETURNING', '_idempotency_key,fee,rate) RETURNING');
  dst := replace(dst, '''app_fee'',fee))', '''app_fee'',fee,''app_fee_rate'',rate))');
  if (length(dst) - length(src)) <> length(' rate smallint;')
     + length('rate:=coalesce((public.gift_fee_at(clock_timestamp())).commission_rate,0); fee:=(total*rate)/100;') - length('fee:=(total*25)/100;')
     + length(',app_fee_rate') + length(',rate') + length(',''app_fee_rate'',rate') then
    raise exception 'process_gift: unexpected source';
  end if;
  execute dst;

  -- settle_host_share: the 15% comes from the same settings row; texts name no fixed app %.
  src := pg_get_functiondef('public.settle_host_share(uuid)'::regprocedure);
  dst := replace(src, 'total_paid bigint := 0;',
    'total_paid bigint := 0; share_rate int := coalesce((public.gift_fee_at(clock_timestamp())).host_guest_share_rate, 15);');
  dst := replace(dst, 'due := (g.coins * 15) / 100;', 'due := (g.coins * share_rate) / 100;');
  dst := replace(dst, '''LIVE host share (15%)''', '''LIVE host share ('' || share_rate || ''%)''');
  dst := replace(dst, ''' coins · 15% of ''', ''' coins · '' || share_rate || ''% of ''');
  dst := replace(dst, '(after the app''''s 25%)', '(after the app''''s share)');
  dst := replace(dst, '''15% from your mic guests''', 'share_rate || ''% from your mic guests''');
  if dst = src or position('* 15)' in dst) > 0 or position('25%' in dst) > 0 or position('(15%)' in dst) > 0 then
    raise exception 'settle_host_share: unexpected source';
  end if;
  execute dst;

  -- app_revenue_report: the rate in force now.
  src := pg_get_functiondef('public.app_revenue_report(uuid,integer)'::regprocedure);
  dst := replace(src, '''rate'', 25,', '''rate'', coalesce((public.gift_fee_at(clock_timestamp())).commission_rate, 0),');
  if dst = src then raise exception 'app_revenue_report: unexpected source'; end if;
  execute dst;

  -- live_room_report: additive app_fee_rate (the rate of this LIVE's host gifts when they all share one).
  src := pg_get_functiondef('public.live_room_report(uuid,uuid)'::regprocedure);
  dst := replace(src, '-- The app keeps 25% of every gift; coins_kept is what reached the host''s wallet.',
    '-- The app keeps its share of every gift (rate per gift); coins_kept is what reached the host''s wallet.
    ''app_fee_rate'', (SELECT CASE WHEN min(x.rate) = max(x.rate) THEN min(x.rate) END FROM (
        SELECT coalesce(g.app_fee_rate, (public.gift_fee_at(g.created_at)).commission_rate) AS rate
          FROM public.gift_transactions g WHERE g.room_id = _room AND g.recipient_id = r.host_id) x),');
  if dst = src then raise exception 'live_room_report: unexpected source'; end if;
  execute dst;
end $m$;
notify pgrst, 'reload schema';
