-- Reseller cities (migration reseller_places; owner, 18 Dec 2026: resellers in Erbil,
-- Sulaimani, Duhok, Kirkuk and Europe). Keep PLACES in src/lib/reseller.ts the same.
alter table public.resellers add column if not exists place text;
alter table public.resellers drop constraint if exists resellers_place_check;
alter table public.resellers add constraint resellers_place_check
  check (place is null or place in ('erbil', 'sulaimani', 'duhok', 'kirkuk', 'europe'));

-- Admin: set a reseller's city ('' or null clears it). Admin-checked, audited, service-only.
create or replace function public.admin_set_reseller_place(_actor uuid, _user uuid, _place text)
returns boolean language plpgsql security definer set search_path = public as $$
declare _p text := nullif(btrim(coalesce(_place, '')), '');
begin
  if not public.has_role(_actor, 'admin') then
    raise exception 'Administrator required' using errcode = '42501';
  end if;
  update public.resellers set place = _p, updated_at = now() where user_id = _user;
  if not found then raise exception 'User not found' using errcode = 'P0002'; end if;
  insert into public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
    values (_actor, 'reseller.place', 'profiles', _user, jsonb_build_object('place', _p));
  return true;
end $$;
revoke all on function public.admin_set_reseller_place(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.admin_set_reseller_place(uuid, uuid, text) to service_role;

-- Both lists carry `place` (additive).
create or replace function public.admin_resellers(_actor uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role(_actor, 'admin') then raise exception 'Administrator required' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(public.reseller_person(r.user_id) || jsonb_build_object(
      'active', r.active, 'since', r.created_at, 'place', r.place,
      'balance', coalesce(w.balance, 0), 'unlimited', coalesce(w.unlimited, false),
      'sales', (select count(*) from public.reseller_transfers t where t.reseller_id = r.user_id),
      'coins', (select coalesce(sum(amount), 0) from public.reseller_transfers t where t.reseller_id = r.user_id),
      'today', (select coalesce(sum(amount), 0) from public.reseller_transfers t where t.reseller_id = r.user_id and t.created_at >= date_trunc('day', now())))
    order by r.active desc, r.created_at)
    from public.resellers r left join public.wallets w on w.user_id = r.user_id), '[]'::jsonb);
end $$;

create or replace function public.reseller_list(_actor uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('me', public.is_reseller(_actor), 'resellers',
    coalesce(jsonb_agg(public.reseller_person(r.user_id) || jsonb_build_object('place', r.place) order by r.created_at), '[]'::jsonb))
  from public.resellers r join public.profiles p on p.id = r.user_id
  where r.active and p.closed_at is null
    and not exists (select 1 from public.user_blocks b where (b.blocker_id = _actor and b.blocked_id = r.user_id) or (b.blocker_id = r.user_id and b.blocked_id = _actor))
$$;
revoke all on function public.admin_resellers(uuid) from public, anon, authenticated;
grant execute on function public.admin_resellers(uuid) to service_role;
revoke all on function public.reseller_list(uuid) from public, anon, authenticated;
grant execute on function public.reseller_list(uuid) to service_role;
