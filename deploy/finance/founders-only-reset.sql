-- Founders-only coin reset (owner, 19 Dec 2026: some people hold two or three accounts).
-- Migration founders_only_reset. Replaces run_coin_reset from founders-by-hand.sql:
-- at coin_resets.run_at every normal wallet of an open account goes to 0, and the wallets of
-- founders (profiles.founder, chosen by hand in Admin → Users, read when the job runs) go to
-- the starter (10,000). Unlimited wallets are left alone. Ledger reason test_reset keeps
-- wallets equal to their ledger sums. Founders get coin_reset_done "+10,000 coins · balance N",
-- everyone else coin_reset_done with body 'cleared'.
create or replace function public.run_coin_reset()
returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare r public.coin_resets%rowtype; w record; n int := 0; f int := 0; removed bigint := 0; target bigint; begin
  select * into r from public.coin_resets where done_at is null and run_at <= now() order by run_at limit 1 for update skip locked;
  if not found then return null; end if;
  for w in
    select wl.*, coalesce(p.founder, false) as is_founder
      from public.wallets wl join public.profiles p on p.id = wl.user_id
     where p.closed_at is null and not coalesce(wl.unlimited, false)
     order by wl.user_id for update of wl
  loop
    target := case when w.is_founder then r.starter else 0 end;
    if target <> w.balance then
      update public.wallets set balance = target, updated_at = now() where id = w.id;
      insert into public.wallet_ledger(wallet_id, user_id, delta, balance_after, reason)
        values (w.id, w.user_id, target - w.balance, target, 'test_reset');
      removed := removed + (w.balance - target);
    end if;
    n := n + 1;
    if w.is_founder then f := f + 1; end if;
  end loop;
  insert into public.notifications(user_id, kind, title, body)
    select p.id, 'coin_reset_done', 'قۆناغی تاقیکردنەوە کۆتایی هات',
           case when coalesce(p.founder, false)
                then '+' || to_char(r.starter, 'FM999,999,999,999') || ' coins · balance ' || to_char(wl.balance, 'FM999,999,999,999,999')
                else 'cleared' end
      from public.profiles p join public.wallets wl on wl.user_id = p.id
     where p.closed_at is null and not coalesce(wl.unlimited, false);
  update public.coin_resets set done_at = now(),
    stats = jsonb_build_object('wallets', n, 'founders', f, 'removed', removed) where id = r.id;
  insert into public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
    values (null, 'coins.test_reset', 'coin_resets', r.id,
            jsonb_build_object('wallets', n, 'founders', f, 'removed', removed, 'starter', r.starter, 'founders_only', true));
  begin perform cron.unschedule('kt-coin-reset'); exception when others then null; end;
  return jsonb_build_object('wallets', n, 'founders', f, 'removed', removed);
end $function$;
revoke all on function public.run_coin_reset() from public, anon, authenticated;
