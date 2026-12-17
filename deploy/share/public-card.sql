-- Shared links (migration public_card): what a link to a video, profile or LIVE shows to people
-- without an account and to link previews (WhatsApp, Telegram, Facebook). Service-only; the node
-- server calls it with the service key and caches answers for a minute.
-- Only public things: public videos of open, non-private accounts; profiles of open accounts
-- (a private account shows no videos); LIVEs that are not test rooms of open accounts.
create or replace function public.public_card(_kind text, _id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  out jsonb;
begin
  if _kind = 'video' then
    select jsonb_build_object(
      'kind', 'video', 'id', v.id, 'caption', coalesce(v.caption, ''), 'video_path', v.video_path,
      'thumb_path', v.thumb_path, 'duration', v.duration_seconds, 'width', v.width, 'height', v.height,
      'likes', v.likes_count, 'comments', v.comments_count, 'views', v.views_count, 'created_at', v.created_at,
      'author', jsonb_build_object('id', p.id, 'display_name', coalesce(p.display_name, ''), 'username', p.username,
        'avatar_url', p.avatar_url, 'verified', coalesce(p.verified, false)))
    into out
    from videos v join profiles p on p.id = v.author_id
    where v.id = _id and v.deleted_at is null and v.visibility = 'public'
      and p.closed_at is null and not coalesce(p.private_account, false);
  elsif _kind = 'profile' then
    select jsonb_build_object(
      'kind', 'profile', 'id', p.id, 'display_name', coalesce(p.display_name, ''), 'username', p.username,
      'avatar_url', p.avatar_url, 'cover_url', p.cover_url, 'bio', coalesce(p.bio, ''),
      'verified', coalesce(p.verified, false), 'private', coalesce(p.private_account, false),
      'followers', (select count(*) from follows f where f.followed_id = p.id),
      'following', (select count(*) from follows f where f.follower_id = p.id),
      'likes', (select coalesce(sum(v.likes_count), 0) from videos v where v.author_id = p.id and v.deleted_at is null),
      'live_room_id', (select r.id from live_rooms r where r.host_id = p.id and r.status = 'live'
                        and r.media_state = 'live' and not r.test_only order by r.created_at desc limit 1),
      'videos', case when coalesce(p.private_account, false) then '[]'::jsonb else coalesce((
        select jsonb_agg(jsonb_build_object('id', x.id, 'thumb_path', x.thumb_path, 'views', x.views_count) order by x.created_at desc)
        from (select v.id, v.thumb_path, v.views_count, v.created_at from videos v
              where v.author_id = p.id and v.deleted_at is null and v.visibility = 'public'
              order by v.created_at desc limit 12) x), '[]'::jsonb) end)
    into out
    from profiles p
    where p.id = _id and p.closed_at is null;
  elsif _kind = 'room' then
    select jsonb_build_object(
      'kind', 'room', 'id', r.id, 'title', coalesce(r.title, ''),
      'live', r.status = 'live' and r.media_state = 'live',
      'viewers', (select count(distinct s.user_id) from live_viewer_sessions s where s.room_id = r.id
                    and s.left_at is null and s.last_seen_at > now() - interval '60 seconds' and s.user_id <> r.host_id),
      'likes', coalesce(r.like_count, 0), 'background_url', r.background_url,
      'host', jsonb_build_object('id', p.id, 'display_name', coalesce(p.display_name, ''), 'username', p.username,
        'avatar_url', p.avatar_url, 'verified', coalesce(p.verified, false)))
    into out
    from live_rooms r join profiles p on p.id = r.host_id
    where r.id = _id and not r.test_only and p.closed_at is null;
  end if;
  return out;
end $$;
revoke all on function public.public_card(text, uuid) from public, anon, authenticated;
grant execute on function public.public_card(text, uuid) to service_role;
