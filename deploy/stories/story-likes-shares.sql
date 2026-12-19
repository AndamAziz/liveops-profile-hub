-- Story likes and videos shared to stories, TikTok style (migration story_likes_shares).
--
-- Likes: a heart on someone's story; the owner sees who liked in "Seen by" and gets one
-- `story_liked` notification per person and story.
-- Shares: anyone can put a public video (their own, or someone else's) on their story. The story
-- keeps no file of its own (media_path 'shared/<video id>', never removed by the sweep or a
-- delete); it plays the video's own file and disappears when the video is no longer open to
-- the person watching (deleted, made non-public, blocked, a private author they don't follow).

create table if not exists public.story_likes (
  story_id uuid not null references public.stories(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (story_id, user_id)
);
create index if not exists story_likes_user_idx on public.story_likes(user_id);
alter table public.story_likes enable row level security;
revoke all on public.story_likes from public, anon, authenticated;

alter table public.stories
  add column if not exists shared_video_id uuid references public.videos(id) on delete set null;
create index if not exists stories_shared_video_idx
  on public.stories(shared_video_id) where shared_video_id is not null;

alter table public.video_shares drop constraint if exists video_shares_channel_check;
alter table public.video_shares add constraint video_shares_channel_check
  check (channel = any (array['copy','native','whatsapp','telegram','facebook','x','other','story']));

-- May _viewer see video _video on a story that _sharer posted?
create or replace function public.story_video_open(_viewer uuid, _video uuid, _sharer uuid)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select coalesce((
    select v.deleted_at is null and v.visibility = 'public' and a.closed_at is null
      and not public.accounts_blocked(_viewer, v.author_id)
      and (v.author_id = _sharer or v.author_id = _viewer or not coalesce(a.private_account, false)
           or exists (select 1 from public.follows f where f.follower_id = _viewer and f.followed_id = v.author_id))
    from public.videos v join public.profiles a on a.id = v.author_id
    where v.id = _video), false);
$$;

create or replace function public.story_share_video(_actor uuid, _video uuid, _caption text default '')
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v public.videos%rowtype; existing uuid; new_id uuid;
begin
  if not exists (select 1 from public.profiles where id = _actor and closed_at is null) then
    raise exception 'Active account required' using errcode = '42501'; end if;
  if public.is_live_banned(_actor) then raise exception 'Account restricted' using errcode = '42501'; end if;
  select * into v from public.videos where id = _video;
  if not found or not public.story_video_open(_actor, _video, _actor) then
    raise exception 'Video unavailable' using errcode = '22023'; end if;
  -- A second tap (or a second share of the same video) gives back the story already up.
  select id into existing from public.stories
   where user_id = _actor and shared_video_id = _video and deleted_at is null and expires_at > now() limit 1;
  if existing is not null then return jsonb_build_object('id', existing, 'again', true); end if;
  if (select count(*) from public.stories where user_id = _actor and deleted_at is null and expires_at > now()) >= 30
     or (select count(*) from public.stories where user_id = _actor and created_at > now() - interval '1 minute') >= 5 then
    raise exception 'Story limit reached' using errcode = 'P0001'; end if;
  insert into public.stories(user_id, media_path, media_type, caption, shared_video_id, sound_id)
  values (_actor, 'shared/' || _video::text, 'video', left(trim(coalesce(_caption, '')), 150), _video, v.sound_id)
  returning id into new_id;
  insert into public.video_shares(video_id, user_id, channel) values (_video, _actor, 'story');
  if v.author_id <> _actor and exists (select 1 from public.profiles p where p.id = v.author_id
       and p.closed_at is null and coalesce(p.notify_social, true)) then
    insert into public.notifications(user_id, kind, title, body, actor_id)
    values (v.author_id, 'story_shared', 'Shared your video to their story', _video::text, _actor);
  end if;
  return jsonb_build_object('id', new_id, 'again', false);
end; $$;

create or replace function public.story_like(_actor uuid, _story uuid, _on boolean)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare s public.stories%rowtype; n integer;
begin
  if not exists (select 1 from public.profiles where id = _actor and closed_at is null) then
    raise exception 'Active account required' using errcode = '42501'; end if;
  select * into s from public.stories where id = _story and deleted_at is null and expires_at > now();
  if not found or s.user_id = _actor or public.accounts_blocked(_actor, s.user_id)
     or (s.media_path like 'shared/%' and not public.story_video_open(_actor, s.shared_video_id, s.user_id)) then
    raise exception 'Story not found' using errcode = '22023'; end if;
  if _on then
    insert into public.story_likes(story_id, user_id) values (s.id, _actor) on conflict do nothing;
    get diagnostics n = row_count;
    insert into public.story_views(story_id, viewer_id) values (s.id, _actor) on conflict do nothing;
    -- One notice per person and story, however often they like it again.
    if n > 0 and not exists (select 1 from public.notifications where user_id = s.user_id and actor_id = _actor
         and kind = 'story_liked' and body = s.id::text)
       and exists (select 1 from public.profiles p where p.id = s.user_id and coalesce(p.notify_social, true)) then
      insert into public.notifications(user_id, kind, title, body, actor_id)
      values (s.user_id, 'story_liked', 'Liked your story', s.id::text, _actor);
    end if;
  else
    delete from public.story_likes where story_id = s.id and user_id = _actor;
  end if;
  return jsonb_build_object('liked', _on);
end; $$;

-- Viewers now say who liked (likers first) and how many likes there are; a shared story's
-- delete hands back no file to remove (it plays the video's own file).
create or replace function public.story_action(_actor uuid, _action text, _story uuid default null::uuid, _path text default null::text, _type text default null::text, _caption text default ''::text)
returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare s public.stories%rowtype; new_id uuid; begin
  if not exists (select 1 from public.profiles where id = _actor and closed_at is null) then
    raise exception 'Active account required' using errcode = '42501'; end if;
  if _action = 'create' then
    if public.is_live_banned(_actor) then raise exception 'Account restricted' using errcode = '42501'; end if;
    if _path is null or _path !~ ('^' || _actor::text || '/stories/[A-Za-z0-9._-]{8,120}$') or _type not in ('image','video') then
      raise exception 'Invalid story' using errcode = '22023'; end if;
    if (select count(*) from public.stories where user_id = _actor and deleted_at is null and expires_at > now()) >= 30
       or (select count(*) from public.stories where user_id = _actor and created_at > now() - interval '1 minute') >= 5 then
      raise exception 'Story limit reached' using errcode = 'P0001'; end if;
    insert into public.stories(user_id, media_path, media_type, caption)
    values (_actor, _path, _type, left(trim(coalesce(_caption,'')), 150)) returning id into new_id;
    return jsonb_build_object('id', new_id);
  end if;
  select * into s from public.stories where id = _story;
  if not found or s.deleted_at is not null then raise exception 'Story not found' using errcode = '22023'; end if;
  if _action = 'view' then
    if s.expires_at <= now() or public.accounts_blocked(_actor, s.user_id) then return jsonb_build_object('ok', false); end if;
    if s.user_id <> _actor then insert into public.story_views(story_id, viewer_id) values (s.id, _actor) on conflict do nothing; end if;
    return jsonb_build_object('ok', true);
  elsif _action = 'delete' then
    if s.user_id <> _actor and not public.has_role(_actor, 'admin') then raise exception 'Owner required' using errcode = '42501'; end if;
    update public.stories set deleted_at = now() where id = s.id;
    if s.media_path like 'shared/%' then return jsonb_build_object('ok', true); end if;
    return jsonb_build_object('ok', true, 'path', s.media_path);
  elsif _action = 'viewers' then
    if s.user_id <> _actor then raise exception 'Owner required' using errcode = '42501'; end if;
    return jsonb_build_object(
      'likes', (select count(*) from public.story_likes l join public.profiles p on p.id = l.user_id
                 where l.story_id = s.id and p.closed_at is null),
      'viewers', coalesce((select jsonb_agg(jsonb_build_object('user_id', p.id, 'name', p.display_name,
        'username', p.username, 'avatar_url', p.avatar_url, 'level', p.level, 'viewed_at', v.viewed_at,
        'liked', l.user_id is not null) order by (l.user_id is not null) desc, v.viewed_at desc)
        from public.story_views v join public.profiles p on p.id = v.viewer_id
        left join public.story_likes l on l.story_id = v.story_id and l.user_id = v.viewer_id
        where v.story_id = s.id and p.closed_at is null), '[]'::jsonb));
  end if;
  raise exception 'Invalid action' using errcode = '22023';
end; $function$;

create or replace function public.story_sweep(_limit integer default 50)
returns text[] language sql security definer set search_path to 'public' as $$
  with due as (
    select id from public.stories where purged_at is null and (expires_at <= now() or deleted_at is not null)
    order by expires_at limit least(greatest(_limit, 1), 200) for update skip locked
  ), done as (
    update public.stories s set purged_at = now(), deleted_at = coalesce(s.deleted_at, now())
    from due where s.id = due.id returning s.media_path
  )
  -- A shared story plays the video's own file: nothing of it is removed.
  select coalesce(array_agg(media_path) filter (where media_path not like 'shared/%'), '{}') from done;
$$;

create or replace function public.story_feed(_actor uuid, _target uuid default null::uuid)
returns jsonb language sql stable security definer set search_path to 'public' as $function$
  with active as (
    select s.* from public.stories s join public.profiles p on p.id = s.user_id
    where s.deleted_at is null and s.expires_at > now() and p.closed_at is null
      and (_target is null or s.user_id = _target)
      and not public.accounts_blocked(_actor, s.user_id)
      and (s.media_path not like 'shared/%' or public.story_video_open(_actor, s.shared_video_id, s.user_id))
  ), grouped as (
    select a.user_id,
      jsonb_agg(jsonb_build_object('id', a.id, 'media_path', a.media_path, 'media_type', a.media_type, 'caption', a.caption,
        'created_at', a.created_at, 'expires_at', a.expires_at,
        'viewed', a.user_id = _actor or exists (select 1 from public.story_views v where v.story_id = a.id and v.viewer_id = _actor),
        'views', case when a.user_id = _actor then (select count(*) from public.story_views v where v.story_id = a.id) end,
        'liked', exists (select 1 from public.story_likes l where l.story_id = a.id and l.user_id = _actor),
        'likes', case when a.user_id = _actor then (select count(*) from public.story_likes l where l.story_id = a.id) end,
        'shared', (select jsonb_build_object('video_id', v.id, 'video_path', v.video_path, 'thumb_path', v.thumb_path,
            'duration', v.duration_seconds, 'width', v.width, 'height', v.height,
            'author_id', au.id, 'author_name', coalesce(nullif(au.display_name, ''), au.username, ''),
            'author_username', au.username, 'author_avatar', au.avatar_url)
          from public.videos v join public.profiles au on au.id = v.author_id
          where a.media_path like 'shared/%' and v.id = a.shared_video_id),
        'sound', (select jsonb_build_object('id', so.id, 'kind', so.kind, 'title', so.title, 'artist', so.artist,
            'owner_name', coalesce(nullif(op.display_name, ''), op.username), 'owner_avatar', op.avatar_url,
            'cover_path', so.cover_path, 'usable', public.sound_visible(_actor, so))
          from public.sounds so left join public.profiles op on op.id = so.owner_id and op.closed_at is null
          where so.id = a.sound_id))
        order by a.created_at) as items,
      bool_and(a.user_id = _actor or exists (select 1 from public.story_views v where v.story_id = a.id and v.viewer_id = _actor)) as seen,
      max(a.created_at) as latest
    from active a group by a.user_id
  )
  select coalesce(jsonb_agg(jsonb_build_object('user_id', g.user_id, 'name', p.display_name, 'username', p.username,
    'avatar_url', p.avatar_url, 'level', p.level, 'seen', g.seen, 'stories', g.items,
    'live_room', (select r.id from public.live_rooms r where r.host_id = g.user_id and r.status = 'live' and not r.test_only limit 1))
    order by (g.user_id = _actor) desc,
      (exists (select 1 from public.follows f where f.follower_id = _actor and f.followed_id = g.user_id)) desc,
      g.seen, g.latest desc), '[]'::jsonb)
  from (select * from grouped order by (user_id = _actor) desc, seen, latest desc limit 60) g
  join public.profiles p on p.id = g.user_id;
$function$;

revoke all on function public.story_video_open(uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.story_share_video(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.story_like(uuid, uuid, boolean) from public, anon, authenticated;
revoke all on function public.story_action(uuid, text, uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.story_sweep(integer) from public, anon, authenticated;
revoke all on function public.story_feed(uuid, uuid) from public, anon, authenticated;
grant execute on function public.story_video_open(uuid, uuid, uuid) to service_role;
grant execute on function public.story_share_video(uuid, uuid, text) to service_role;
grant execute on function public.story_like(uuid, uuid, boolean) to service_role;

-- Closing an account also takes back that person's story likes.
do $mig$
declare def text;
begin
  def := pg_get_functiondef('public.close_community_account'::regproc);
  if position('story_likes' in def) = 0 then
    def := replace(def, 'DELETE FROM public.story_views WHERE viewer_id=_actor;',
      'DELETE FROM public.story_views WHERE viewer_id=_actor; DELETE FROM public.story_likes WHERE user_id=_actor;');
    if position('story_likes' in def) = 0 then raise exception 'close_community_account not patched'; end if;
    execute def;
  end if;
end $mig$;
