-- Reference copy of migrations drop_gone_mic_guests_fn / drop_gone_mic_guests_job.
-- A mic guest who is no longer in the LIVE (no page heartbeat for 95s, or left the LIVE
-- more than 20s ago without coming back) loses the seat, like TikTok. Service-only.
CREATE OR REPLACE FUNCTION public.drop_gone_mic_guests()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE n integer := 0; s record;
BEGIN
  FOR s IN
    SELECT ls.id, ls.room_id, ls.user_id
      FROM public.live_seats ls
      JOIN public.live_rooms r ON r.id = ls.room_id AND r.status = 'live'
     WHERE ls.status = 'active'
       AND ls.updated_at < clock_timestamp() - interval '60 seconds'
       AND NOT EXISTS (
         SELECT 1 FROM public.live_viewer_sessions v
          WHERE v.room_id = ls.room_id AND v.user_id = ls.user_id
            AND ((v.left_at IS NULL AND v.last_seen_at > clock_timestamp() - interval '95 seconds')
                 OR v.left_at > clock_timestamp() - interval '20 seconds'))
     FOR UPDATE OF ls SKIP LOCKED
  LOOP
    UPDATE public.live_seats SET status = 'ended', updated_at = clock_timestamp() WHERE id = s.id;
    UPDATE public.live_participants SET left_at = clock_timestamp()
     WHERE room_id = s.room_id AND user_id = s.user_id AND left_at IS NULL;
    n := n + 1;
  END LOOP;
  RETURN n;
END $function$;
REVOKE ALL ON FUNCTION public.drop_gone_mic_guests() FROM PUBLIC, anon, authenticated;

SELECT cron.schedule('kt-drop-gone-guests', '15 seconds', 'SELECT public.drop_gone_mic_guests()');
