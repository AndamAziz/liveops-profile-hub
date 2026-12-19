-- Founder badge chosen by the owner (migration founders_by_hand, 18 Dec 2026): the coin reset
-- no longer gives it to every account; admins add or remove it by username in Admin → Users.
create or replace function public.run_coin_reset()
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.coin_resets%rowtype; w record; n int := 0; removed bigint := 0; begin
  select * into r from public.coin_resets where done_at is null and run_at <= now() order by run_at limit 1 for update skip locked;
  if not found then return null; end if;
  for w in
    select wl.* from public.wallets wl join public.profiles p on p.id = wl.user_id
     where p.closed_at is null and not coalesce(wl.unlimited, false)
     order by wl.user_id for update of wl
  loop
    if r.starter <> w.balance then
      update public.wallets set balance = r.starter, updated_at = now() where id = w.id;
      insert into public.wallet_ledger(wallet_id, user_id, delta, balance_after, reason)
        values (w.id, w.user_id, r.starter - w.balance, r.starter, 'test_reset');
      removed := removed + (w.balance - r.starter);
    end if;
    n := n + 1;
  end loop;
  insert into public.notifications(user_id, kind, title, body)
    select p.id, 'coin_reset_done', 'قۆناغی تاقیکردنەوە کۆتایی هات',
           '+' || to_char(r.starter, 'FM999,999,999,999') || ' coins · balance ' || to_char(wl.balance, 'FM999,999,999,999,999')
      from public.profiles p join public.wallets wl on wl.user_id = p.id
     where p.closed_at is null;
  update public.coin_resets set done_at = now(),
    stats = jsonb_build_object('wallets', n, 'removed', removed) where id = r.id;
  insert into public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
    values (null, 'coins.test_reset', 'coin_resets', r.id, jsonb_build_object('wallets', n, 'removed', removed, 'starter', r.starter));
  begin perform cron.unschedule('kt-coin-reset'); exception when others then null; end;
  return jsonb_build_object('wallets', n, 'removed', removed);
end $$;
revoke all on function public.run_coin_reset() from public, anon, authenticated;
grant execute on function public.run_coin_reset() to service_role;

-- The founders, newest first (admin-checked).
create or replace function public.admin_founders(_actor uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role(_actor, 'admin') then raise exception 'Administrator required' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'username', p.username,
      'name', coalesce(nullif(p.display_name, ''), p.username), 'avatar_url', p.avatar_url) order by p.username)
    from public.profiles p where p.founder and p.closed_at is null), '[]'::jsonb);
end $$;
revoke all on function public.admin_founders(uuid) from public, anon, authenticated;
grant execute on function public.admin_founders(uuid) to service_role;

-- Give or take the badge by username (admin-checked, audited).
create or replace function public.admin_set_founder(_actor uuid, _username text, _on boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare target public.profiles%rowtype; begin
  if not public.has_role(_actor, 'admin') then raise exception 'Administrator required' using errcode = '42501'; end if;
  select * into target from public.profiles
   where username = lower(btrim(ltrim(btrim(coalesce(_username, '')), '@'))) and closed_at is null;
  if not found then raise exception 'User not found' using errcode = 'P0002'; end if;
  update public.profiles set founder = coalesce(_on, false) where id = target.id;
  insert into public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
    values (_actor, 'founder.set', 'profiles', target.id, jsonb_build_object('username', target.username, 'on', coalesce(_on, false)));
  return public.admin_founders(_actor);
end $$;
revoke all on function public.admin_set_founder(uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.admin_set_founder(uuid, text, boolean) to service_role;

-- The reset notices no longer promise the badge.
update public.notifications
   set body = 'جزدانی هەمووان دەگەڕێتەوە بۆ 10,000 کۆین.'
 where kind = 'coin_reset_soon' and body is distinct from 'last_day';
