CREATE OR REPLACE FUNCTION public.bootstrap_first_admin() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
IF lower(NEW.email)='andam@outlook.com' AND NEW.email_confirmed_at IS NOT NULL THEN
PERFORM pg_advisory_xact_lock(hashtextextended('liveops.first_admin',0));
IF NOT EXISTS(SELECT 1 FROM public.audit_logs WHERE action='admin.bootstrap') THEN
INSERT INTO public.user_roles(user_id,role) VALUES(NEW.id,'admin') ON CONFLICT(user_id,role) DO NOTHING;
INSERT INTO public.audit_logs(actor_id,action,entity_type,entity_id) VALUES(NEW.id,'admin.bootstrap','user_roles',NEW.id);
END IF;
END IF;
RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.bootstrap_first_admin() FROM PUBLIC,anon,authenticated;