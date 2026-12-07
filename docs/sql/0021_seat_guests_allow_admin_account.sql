-- 0021: any account (the administrator included) can be invited to a LIVE seat
-- or co-host invitation. Applied as migrations "seat_guests_allow_admin_account"
-- and "guest_action_allow_admin_account". Guests are still refused when live-banned,
-- blocked by the host, closed, or busy in another LIVE.
DO $$
DECLARE d text;
BEGIN
  d := pg_get_functiondef('public.seat_action'::regproc);
  IF position('IF public.has_role(who, ''admin'') OR public.is_live_banned(who)' in d) > 0 THEN
    EXECUTE replace(d, 'IF public.has_role(who, ''admin'') OR public.is_live_banned(who)', 'IF public.is_live_banned(who)');
  END IF;
END $$;

DO $$
DECLARE d text;
BEGIN
  d := pg_get_functiondef('public.guest_action'::regproc);
  d := replace(d, 'OR public.is_live_banned(_actor) OR public.has_role(_actor,''admin'')', 'OR public.is_live_banned(_actor)');
  d := replace(d, ' OR public.has_role(_receiver,''admin'')', '');
  EXECUTE d;
END $$;
