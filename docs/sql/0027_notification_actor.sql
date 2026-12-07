-- 0027: notifications remember who triggered them, so the Inbox can show the person's
-- name, @username and picture (LIVE alerts used to show the room id).
-- Applied as migration "notification_actor".
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS notifications_actor_idx ON public.notifications(actor_id);

-- Existing rows: LIVE alerts keep the room id in body; follows and video alerts keep a name.
UPDATE public.notifications n SET actor_id = r.host_id
  FROM public.live_rooms r
 WHERE n.actor_id IS NULL AND n.kind = 'live_started' AND n.body = r.id::text;
UPDATE public.notifications n SET actor_id = p.id
  FROM public.profiles p
 WHERE n.actor_id IS NULL AND n.kind IN ('follow','video_like','video_comment')
   AND (SELECT count(*) FROM public.profiles q WHERE q.display_name = n.body) = 1
   AND p.display_name = n.body;

DO $$
DECLARE d text;
BEGIN
  d := pg_get_functiondef('public.notify_verified_live'::regproc);
  d := replace(d,
    'INSERT INTO public.notifications(user_id,kind,title,body) SELECT f.follower_id,''live_started'',''Creator is live'',NEW.id::text',
    'INSERT INTO public.notifications(user_id,kind,title,body,actor_id) SELECT f.follower_id,''live_started'',''Creator is live'',NEW.id::text,NEW.host_id');
  IF position('body,actor_id' in d) = 0 THEN RAISE EXCEPTION 'notify_verified_live anchor not found'; END IF;
  EXECUTE d;

  d := pg_get_functiondef('public.community_action'::regproc);
  d := replace(d,
    'INSERT INTO public.notifications(user_id,kind,title,body) SELECT _target,''follow'',''New follower'',display_name FROM public.profiles WHERE id=_actor;',
    'INSERT INTO public.notifications(user_id,kind,title,body,actor_id) SELECT _target,''follow'',''New follower'',display_name,_actor FROM public.profiles WHERE id=_actor;');
  IF position('body,actor_id' in d) = 0 THEN RAISE EXCEPTION 'community_action anchor not found'; END IF;
  EXECUTE d;

  d := pg_get_functiondef('public.guest_action'::regproc);
  d := replace(d,
    'INSERT INTO public.notifications(user_id,kind,title,body) VALUES(_receiver,''guest_invitation'',''Guest invitation'',entity::text);',
    'INSERT INTO public.notifications(user_id,kind,title,body,actor_id) VALUES(_receiver,''guest_invitation'',''Guest invitation'',entity::text,_actor);');
  IF position('body,actor_id' in d) = 0 THEN RAISE EXCEPTION 'guest_action anchor not found'; END IF;
  EXECUTE d;
END $$;
