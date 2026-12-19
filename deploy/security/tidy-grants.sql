-- Security tidy-up (owner, 18 Dec 2026; migration tidy_table_grants).
-- Old default grants let the browser roles (anon, authenticated) insert, update, delete,
-- truncate and add triggers on tables whose writes only ever happen in service-only functions.
-- Row level security already refused every such write (these tables have read policies only),
-- and the REST API cannot truncate, so nothing changes for the app: this only removes rights
-- nobody uses. Reads stay exactly as they were.

-- Written only by service-only functions: browsers keep their read policy, nothing else.
do $$
declare t text;
begin
  foreach t in array array[
    'account_deletions','chat_visibility','level_up_events','live_events','live_invitations',
    'media_webhook_events','pk_match_queue','room_likes','room_moderators','room_user_controls',
    'user_blocks'
  ] loop
    execute format('revoke insert, update, delete, truncate, trigger, references on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- Admins save the PK settings through their own signed-in client (admin-only update policy),
-- so authenticated keeps update; nobody else needs to write it.
revoke insert, delete, truncate, trigger, references on public.battle_settings from authenticated;
revoke insert, update, delete, truncate, trigger, references on public.battle_settings from anon;

-- Read-only tables that still carried truncate/trigger/references.
do $$
declare t text;
begin
  foreach t in array array[
    'live_seats','videos','video_comments','video_comment_likes','video_likes','video_saves',
    'video_shares','video_views'
  ] loop
    execute format('revoke truncate, trigger, references on public.%I from anon, authenticated', t);
  end loop;
end $$;
