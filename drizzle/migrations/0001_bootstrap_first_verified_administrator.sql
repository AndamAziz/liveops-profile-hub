CREATE FUNCTION public.bootstrap_first_admin() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
IF NEW.email='andam@outlook.com' AND NEW.email_confirmed_at IS NOT NULL THEN
PERFORM pg_advisory_xact_lock(hashtextextended('liveops.first_admin',0));
IF NOT EXISTS(SELECT 1 FROM public.audit_logs WHERE action='admin.bootstrap') THEN
INSERT INTO public.user_roles(user_id,role) VALUES(NEW.id,'admin') ON CONFLICT(user_id,role) DO NOTHING;
INSERT INTO public.audit_logs(actor_id,action,entity_type,entity_id) VALUES(NEW.id,'admin.bootstrap','user_roles',NEW.id);
END IF;
END IF;
RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.bootstrap_first_admin() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER first_admin_bootstrap AFTER INSERT OR UPDATE OF email,email_confirmed_at ON auth.users FOR EACH ROW EXECUTE FUNCTION public.bootstrap_first_admin();
DO $$ DECLARE target uuid; BEGIN SELECT id INTO target FROM auth.users WHERE email='andam@outlook.com' AND email_confirmed_at IS NOT NULL; IF target IS NOT NULL THEN PERFORM pg_advisory_xact_lock(hashtextextended('liveops.first_admin',0)); IF NOT EXISTS(SELECT 1 FROM public.audit_logs WHERE action='admin.bootstrap') THEN INSERT INTO public.user_roles(user_id,role) VALUES(target,'admin') ON CONFLICT(user_id,role) DO NOTHING; INSERT INTO public.audit_logs(actor_id,action,entity_type,entity_id) VALUES(target,'admin.bootstrap','user_roles',target); END IF; END IF; END; $$;