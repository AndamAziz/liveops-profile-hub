DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['profiles','follows','live_rooms','live_participants','live_viewer_sessions','pk_battles','pk_participants','pk_score_events','gifts','wallets','wallet_ledger','gift_transactions','coin_packages','purchases','chat_messages','notifications','reports','moderation_actions','user_roles','audit_logs'] LOOP EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t); EXECUTE format('GRANT SELECT ON public.%I TO authenticated', t); END LOOP; END $$;
GRANT UPDATE(display_name,avatar_url,bio) ON public.profiles TO authenticated;
GRANT INSERT,DELETE ON public.follows TO authenticated;
GRANT UPDATE(read_at) ON public.notifications TO authenticated;
REVOKE ALL ON FUNCTION public.has_role(uuid,public.app_role) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid,public.app_role) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.process_gift(uuid,uuid,uuid,uuid,integer,uuid,uuid) FROM PUBLIC,anon,authenticated;