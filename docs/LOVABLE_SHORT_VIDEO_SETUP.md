# Kurd Tik — Short-video database setup (for Lovable)

> **کوردی:** ئەم فایلە تەنها یەک جار پێویستە. لە Lovable، تەواوی بەشی «Prompt for Lovable» کۆپی بکە و بینێرە.
> Lovable خشتەکان (tables)، trigger و bucket ـی ڤیدیۆ دروست دەکات. دوای ئەوە بەشی ڤیدیۆی کورت (For You، بارکردن، لایک، کۆمێنت، هاشتاگ) بە تەواوی کاردەکات.
> تا ئەو کاتە، ئەپەکە بە ئاسایی کاردەکات و لە جیاتی ڤیدیۆ پەیامی «ڤیدیۆی کورت خەریکە ئامادە دەبێت» پیشان دەدات.

The member app (feed, upload, discover, profile grid) is already in the code. It calls the
server function in `src/lib/videos.server.ts`, which answers `ready: false` until the tables
below exist. Per `AGENTS.md`, schema changes are made by Lovable, not by hand — so this
document is the hand-off.

## Prompt for Lovable

Copy everything between the two lines and send it to Lovable:

---

Please create a database migration for Kurd Tik short videos exactly as specified below. Do not
change any existing table, function or policy. All writes happen from server functions with the
service role, so the new tables only need SELECT policies for signed-in users. After the
migration, regenerate `src/integrations/supabase/types.ts`. Do not change any React code.

```sql
-- 1) Videos -------------------------------------------------------------------
create table public.videos (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  video_path text not null check (char_length(video_path) between 3 and 512),
  thumb_path text check (thumb_path is null or char_length(thumb_path) <= 512),
  caption text not null default '' check (char_length(caption) <= 2200),
  hashtags text[] not null default '{}' check (cardinality(hashtags) <= 30),
  sound_title text check (sound_title is null or char_length(sound_title) <= 120),
  duration_seconds numeric(7,2) check (duration_seconds is null or duration_seconds between 0 and 900),
  width integer check (width is null or width between 1 and 8192),
  height integer check (height is null or height between 1 and 8192),
  visibility text not null default 'public' check (visibility in ('public','followers','private')),
  allow_comments boolean not null default true,
  likes_count integer not null default 0,
  comments_count integer not null default 0,
  saves_count integer not null default 0,
  shares_count integer not null default 0,
  views_count bigint not null default 0,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index videos_public_recent_idx on public.videos (created_at desc)
  where deleted_at is null and visibility = 'public';
create index videos_author_idx on public.videos (author_id, created_at desc) where deleted_at is null;
create index videos_hashtags_idx on public.videos using gin (hashtags);
create index videos_views_idx on public.videos (views_count desc) where deleted_at is null;

-- 2) Engagement ---------------------------------------------------------------
create table public.video_likes (
  video_id uuid not null references public.videos(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (video_id, user_id)
);
create index video_likes_user_idx on public.video_likes (user_id, created_at desc);

create table public.video_saves (
  video_id uuid not null references public.videos(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (video_id, user_id)
);
create index video_saves_user_idx on public.video_saves (user_id, created_at desc);

create table public.video_comments (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.videos(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.video_comments(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  likes_count integer not null default 0,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index video_comments_video_idx on public.video_comments (video_id, created_at desc) where deleted_at is null;
create index video_comments_author_idx on public.video_comments (author_id, created_at desc);

create table public.video_comment_likes (
  comment_id uuid not null references public.video_comments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

create table public.video_shares (
  id bigint generated always as identity primary key,
  video_id uuid not null references public.videos(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  channel text not null check (channel in ('copy','native','whatsapp','telegram','facebook','x','other')),
  created_at timestamptz not null default now()
);

create table public.video_views (
  id bigint generated always as identity primary key,
  video_id uuid not null references public.videos(id) on delete cascade,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  watched_ms integer not null default 0 check (watched_ms between 0 and 3600000),
  completed boolean not null default false,
  created_at timestamptz not null default now()
);
create index video_views_viewer_idx on public.video_views (viewer_id, created_at desc);
create index video_views_video_viewer_idx on public.video_views (video_id, viewer_id, created_at desc);

-- 3) Counters owned by the database (atomic, retry-safe) ----------------------
create or replace function public.video_engagement_counter()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'video_likes' then
    if tg_op = 'INSERT' then update videos set likes_count = likes_count + 1 where id = new.video_id;
    else update videos set likes_count = greatest(0, likes_count - 1) where id = old.video_id; end if;
  elsif tg_table_name = 'video_saves' then
    if tg_op = 'INSERT' then update videos set saves_count = saves_count + 1 where id = new.video_id;
    else update videos set saves_count = greatest(0, saves_count - 1) where id = old.video_id; end if;
  elsif tg_table_name = 'video_shares' then
    update videos set shares_count = shares_count + 1 where id = new.video_id;
  elsif tg_table_name = 'video_views' then
    update videos set views_count = views_count + 1 where id = new.video_id;
  elsif tg_table_name = 'video_comment_likes' then
    if tg_op = 'INSERT' then update video_comments set likes_count = likes_count + 1 where id = new.comment_id;
    else update video_comments set likes_count = greatest(0, likes_count - 1) where id = old.comment_id; end if;
  end if;
  return null;
end $$;

create trigger video_likes_count after insert or delete on public.video_likes
  for each row execute function public.video_engagement_counter();
create trigger video_saves_count after insert or delete on public.video_saves
  for each row execute function public.video_engagement_counter();
create trigger video_shares_count after insert on public.video_shares
  for each row execute function public.video_engagement_counter();
create trigger video_views_count after insert on public.video_views
  for each row execute function public.video_engagement_counter();
create trigger video_comment_likes_count after insert or delete on public.video_comment_likes
  for each row execute function public.video_engagement_counter();

create or replace function public.video_comment_counter()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and new.deleted_at is null then
    update videos set comments_count = comments_count + 1 where id = new.video_id;
  elsif tg_op = 'UPDATE' and old.deleted_at is null and new.deleted_at is not null then
    update videos set comments_count = greatest(0, comments_count - 1) where id = new.video_id;
  end if;
  return null;
end $$;
create trigger video_comments_count after insert or update of deleted_at on public.video_comments
  for each row execute function public.video_comment_counter();

-- 4) Row level security: reads only; all writes go through the service role ---
alter table public.videos enable row level security;
alter table public.video_likes enable row level security;
alter table public.video_saves enable row level security;
alter table public.video_comments enable row level security;
alter table public.video_comment_likes enable row level security;
alter table public.video_shares enable row level security;
alter table public.video_views enable row level security;

create policy "Public videos are readable" on public.videos for select to authenticated
  using (deleted_at is null and (visibility = 'public' or author_id = auth.uid()));
create policy "Own likes are readable" on public.video_likes for select to authenticated
  using (user_id = auth.uid());
create policy "Own saves are readable" on public.video_saves for select to authenticated
  using (user_id = auth.uid());
create policy "Comments on readable videos" on public.video_comments for select to authenticated
  using (deleted_at is null and exists (
    select 1 from public.videos v where v.id = video_id and v.deleted_at is null
      and (v.visibility = 'public' or v.author_id = auth.uid())));
create policy "Own comment likes are readable" on public.video_comment_likes for select to authenticated
  using (user_id = auth.uid());

revoke insert, update, delete on public.videos, public.video_likes, public.video_saves,
  public.video_comments, public.video_comment_likes, public.video_shares, public.video_views
  from anon, authenticated;

-- 5) Storage bucket for video files and cover images -------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('videos', 'videos', true, 104857600,
        array['video/mp4','video/webm','video/quicktime','image/jpeg','image/webp','image/png'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "Members upload videos to their own folder" on storage.objects for insert
  to authenticated with check (bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Members delete their own video files" on storage.objects for delete
  to authenticated using (bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text);
```

---

## What the code expects

| Object | Used by |
| --- | --- |
| `videos` + counters | For You / Following / profile grid / hashtag / search feeds |
| `video_likes`, `video_saves` | heart and bookmark buttons, *Liked* and *Saved* profile tabs |
| `video_comments`, `video_comment_likes` | comment sheet, replies, comment hearts |
| `video_shares`, `video_views` | share sheet tracking, view counts, "already seen" ranking |
| `videos` storage bucket | `src/components/kt/create.tsx` uploads `<user id>/<uuid>.mp4` and a `.jpg` cover |
| `notifications` (existing) | `video_like` and `video_comment` kinds are inserted for creators |

## Verification after Lovable runs it

1. Open `/create`, upload a short MP4 — it should land on `/video/<id>` and play.
2. `/home` shows the video in **For you**; like, save, comment and share update the counters.
3. A second account sees a `video_like` / `video_comment` notification in **Inbox**.
4. `/discover?tag=<hashtag>` lists the video; the profile grid shows it with its view count.

## Scaling notes

- The For You ranking (`rankScore` in `src/lib/videos-schemas.ts`) runs over the latest 500
  public videos per request. Past roughly 50k videos, move it into a PostgreSQL function or a
  materialized `video_scores` table refreshed by `pg_cron`.
- Large uploads go straight from the browser to Storage (not through the app server). For HLS
  transcoding and adaptive bitrate, add a media provider (Mux, Cloudflare Stream or Bunny Stream)
  later; the `video_path` column can then hold the provider playback ID.
