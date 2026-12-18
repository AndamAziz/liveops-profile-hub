-- Notifications in the Android app (migration app_push_fcm).
-- The app registers a Firebase Cloud Messaging token; it is kept in push_subscriptions next to
-- the browsers' Web Push devices, as kind 'fcm' with endpoint 'fcm:<token>' (no keys), so the
-- queue trigger, the 10-devices limit, sign-out and account closure all work for it unchanged.
-- The Firebase settings the owner uploads in Admin → Integrations live in push_fcm_config
-- (service-only, one row, written only by the admin-checked, audited admin_set_fcm_config).

alter table public.push_subscriptions add column if not exists kind text not null default 'web';
alter table public.push_subscriptions drop constraint if exists push_subscriptions_kind_check;
alter table public.push_subscriptions add constraint push_subscriptions_kind_check
  check (kind in ('web', 'fcm'));
alter table public.push_subscriptions drop constraint if exists push_subscriptions_endpoint_check;
alter table public.push_subscriptions add constraint push_subscriptions_endpoint_check check (
  length(endpoint) <= 1024 and (
    (kind = 'web' and endpoint ~ '^https://')
    or (kind = 'fcm' and endpoint ~ '^fcm:[A-Za-z0-9_:-]+$' and length(endpoint) >= 24)));
alter table public.push_subscriptions drop constraint if exists push_subscriptions_p256dh_check;
alter table public.push_subscriptions drop constraint if exists push_subscriptions_auth_check;
alter table public.push_subscriptions drop constraint if exists push_subscriptions_keys_check;
alter table public.push_subscriptions add constraint push_subscriptions_keys_check check (
  (kind = 'web' and length(p256dh) between 80 and 120 and length(auth) between 16 and 40)
  or (kind = 'fcm' and p256dh = '' and auth = ''));

create or replace function public.push_claim(_limit integer default 50)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare r jsonb;
begin
  with claimed as (
    delete from public.push_outbox o
    where o.id in (select id from public.push_outbox order by id limit greatest(1, least(_limit, 200)) for update skip locked)
    returning o.notification_id, o.user_id, o.created_at
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', n.id, 'user_id', n.user_id, 'kind', n.kind, 'title', n.title, 'body', n.body,
    'actor_id', n.actor_id, 'actor_name', coalesce(nullif(p.display_name, ''), p.username),
    'unread', (select count(*) from public.notifications u where u.user_id = n.user_id and u.read_at is null),
    'subs', (select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh,
               'auth', s.auth, 'lang', s.lang, 'kind', s.kind)), '[]'::jsonb)
             from public.push_subscriptions s where s.user_id = n.user_id)
  )), '[]'::jsonb) into r
  from claimed c
  join public.notifications n on n.id = c.notification_id
  left join public.profiles p on p.id = n.actor_id
  where c.created_at > now() - interval '10 minutes' and n.read_at is null;
  return r;
end $$;
revoke all on function public.push_claim(integer) from public, anon, authenticated;
grant execute on function public.push_claim(integer) to service_role;

create table if not exists public.push_fcm_config (
  id boolean primary key default true check (id),
  project_id text not null check (project_id ~ '^[a-z][a-z0-9-]{4,40}$'),
  client_email text not null check (client_email ~ '^[A-Za-z0-9._-]+@[a-z0-9.-]+\.iam\.gserviceaccount\.com$'),
  private_key text not null check (private_key like '-----BEGIN PRIVATE KEY-----%' and length(private_key) < 8000),
  app_id text not null check (app_id ~ '^1:[0-9]{5,20}:android:[0-9a-f]{6,40}$'),
  api_key text not null check (api_key ~ '^AIza[0-9A-Za-z_-]{20,60}$'),
  sender_id text not null check (sender_id ~ '^[0-9]{5,20}$'),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
alter table public.push_fcm_config enable row level security;
revoke all on table public.push_fcm_config from public, anon, authenticated;
grant all on table public.push_fcm_config to service_role;

-- Saves the Firebase settings (admins only; the server checked the key with Google first).
create or replace function public.admin_set_fcm_config(_actor uuid, _config jsonb)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare prev text;
begin
  if not public.has_role(_actor, 'admin') then raise exception 'Admin required' using errcode = '42501'; end if;
  select f.project_id into prev from public.push_fcm_config f where f.id;
  insert into public.push_fcm_config as f (id, project_id, client_email, private_key, app_id, api_key, sender_id, updated_at, updated_by)
  values (true, _config->>'project_id', _config->>'client_email', _config->>'private_key',
          _config->>'app_id', _config->>'api_key', _config->>'sender_id', now(), _actor)
  on conflict (id) do update set project_id = excluded.project_id, client_email = excluded.client_email,
    private_key = excluded.private_key, app_id = excluded.app_id, api_key = excluded.api_key,
    sender_id = excluded.sender_id, updated_at = excluded.updated_at, updated_by = excluded.updated_by;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    values (_actor, 'push.fcm_config', 'push_fcm_config', null,
            jsonb_build_object('from', prev, 'to', _config->>'project_id', 'client_email', _config->>'client_email'));
  return jsonb_build_object('project_id', _config->>'project_id');
end $$;
revoke all on function public.admin_set_fcm_config(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.admin_set_fcm_config(uuid, jsonb) to service_role;
