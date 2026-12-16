-- Account closure removes the person's own content and personal settings (Google Play's
-- account-deletion rule), keeping only what must stay: wallet, ledger, gift and cash-out records
-- (financial evidence), reports, moderation and audit logs (safety), and LIVE chat lines, which
-- already show "Deleted account". Video/story files are removed by the server (close_account).
CREATE OR REPLACE FUNCTION public.close_community_account(_actor uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ DECLARE r record; BEGIN
IF public.has_role(_actor,'admin') THEN RAISE EXCEPTION 'Administrator cannot close this account' USING ERRCODE='42501'; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended('live-user-'||_actor::text,0));
FOR r IN SELECT id FROM public.live_rooms WHERE host_id=_actor AND status='live' LOOP PERFORM public.end_community_room(_actor,r.id); END LOOP;
PERFORM 1 FROM public.wallets WHERE user_id=_actor FOR UPDATE;
INSERT INTO public.account_deletions(user_id) VALUES(_actor) ON CONFLICT DO NOTHING;
UPDATE public.profiles SET display_name='Deleted account',bio='',avatar_url=NULL,cover_url=NULL,username=NULL,closed_at=coalesce(closed_at,clock_timestamp()) WHERE id=_actor;
DELETE FROM public.follows WHERE follower_id=_actor OR followed_id=_actor; DELETE FROM public.user_blocks WHERE blocker_id=_actor OR blocked_id=_actor; DELETE FROM public.notifications WHERE user_id=_actor; DELETE FROM public.pk_match_queue WHERE host_id=_actor;
UPDATE public.live_viewer_sessions SET left_at=clock_timestamp() WHERE user_id=_actor AND left_at IS NULL;
-- Own content and activity on videos and stories.
UPDATE public.video_comments SET deleted_at=clock_timestamp() WHERE author_id=_actor AND deleted_at IS NULL;
DELETE FROM public.video_comments WHERE author_id=_actor;
DELETE FROM public.video_likes WHERE user_id=_actor; DELETE FROM public.video_saves WHERE user_id=_actor;
DELETE FROM public.video_comment_likes WHERE user_id=_actor; DELETE FROM public.video_shares WHERE user_id=_actor;
DELETE FROM public.video_views WHERE viewer_id=_actor;
DELETE FROM public.videos WHERE author_id=_actor;
DELETE FROM public.story_views WHERE viewer_id=_actor; DELETE FROM public.stories WHERE user_id=_actor;
-- Personal settings, devices and diagnostics.
DELETE FROM public.profile_links WHERE user_id=_actor;
DELETE FROM public.follow_alerts WHERE user_id=_actor OR target_id=_actor;
DELETE FROM public.push_outbox WHERE user_id=_actor; DELETE FROM public.push_subscriptions WHERE user_id=_actor;
DELETE FROM public.verify_requests WHERE user_id=_actor;
DELETE FROM public.host_moderators WHERE user_id=_actor OR host_id=_actor; DELETE FROM public.room_moderators WHERE user_id=_actor;
DELETE FROM public.media_reports WHERE user_id=_actor;
DELETE FROM public.konkan_xp_log WHERE user_id=_actor; DELETE FROM public.konkan_stats WHERE user_id=_actor;
INSERT INTO public.audit_logs(actor_id,action,entity_type,entity_id) VALUES(_actor,'account.closed','profiles',_actor); END; $function$;
REVOKE ALL ON FUNCTION public.close_community_account(uuid) FROM PUBLIC, anon, authenticated;
