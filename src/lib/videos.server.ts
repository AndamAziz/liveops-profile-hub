import type { SupabaseClient } from "@supabase/supabase-js";
import type { VideoItem, VideoRequest } from "./videos-schemas";
import type { SoundCard } from "./sounds-schemas";
import { extractHashtags, rankScore } from "./videos-schemas";
import { videosPublicUrl } from "./storage-url";
import { WORDS_MESSAGE } from "./word-filter";

/**
 * Short-video operations. Every call runs after the caller identity was verified by the
 * auth middleware; writes use the service client so counters, notifications and privacy
 * rules stay server-owned. The short-video tables are typed loosely because they are
 * created by the Lovable setup in docs/LOVABLE_SHORT_VIDEO_SETUP.md; until that runs,
 * every read answers `ready: false` instead of failing.
 */
type Db = SupabaseClient;
type Row = Record<string, unknown>;

const PAGE = 8;
const GRID_PAGE = 24;
const VIDEO_COLUMNS =
  "id,author_id,video_path,thumb_path,caption,hashtags,sound_title,sound_id,media_kind,duration_seconds,visibility,allow_comments,likes_count,comments_count,saves_count,shares_count,views_count,created_at";

class NotReady extends Error {}

function check<T>(r: { data: T; error: { code?: string; message: string } | null }): T {
  if (r.error) {
    if (
      r.error.code === "PGRST205" ||
      r.error.code === "42P01" ||
      r.error.code === "PGRST200" ||
      /does not exist|schema cache/i.test(r.error.message)
    )
      throw new NotReady();
    throw new Error("Video service unavailable");
  }
  return r.data;
}

const publicUrl = videosPublicUrl;

async function blockedIds(db: Db, actor: string) {
  const r = check(
    await db
      .from("user_blocks")
      .select("blocker_id,blocked_id")
      .or(`blocker_id.eq.${actor},blocked_id.eq.${actor}`),
  ) as { blocker_id: string; blocked_id: string }[];
  return new Set(r.map((b) => (b.blocker_id === actor ? b.blocked_id : b.blocker_id)));
}

async function followedIds(db: Db, actor: string) {
  const r = check(
    await db.from("follows").select("followed_id").eq("follower_id", actor).limit(5000),
  ) as { followed_id: string }[];
  return new Set(r.map((f) => f.followed_id));
}

/** Drops posts of private accounts the actor does not follow (owners always see their own). */
async function hidePrivate(db: Db, actor: string, follows: Set<string>, rows: Row[]) {
  const authors = [...new Set(rows.map((r) => String(r["author_id"])))].filter(
    (a) => a !== actor && !follows.has(a),
  );
  if (!authors.length) return rows;
  const closed = new Set(
    (
      check(
        await db.from("profiles").select("id").in("id", authors).eq("private_account", true),
      ) as { id: string }[]
    ).map((p) => p.id),
  );
  return closed.size ? rows.filter((v) => !closed.has(String(v["author_id"]))) : rows;
}

async function hydrate(db: Db, actor: string, rows: Row[], follows?: Set<string>) {
  if (rows.length === 0) return [] as VideoItem[];
  const ids = rows.map((r) => String(r["id"]));
  const authors = [...new Set(rows.map((r) => String(r["author_id"])))];
  const soundIds = rows.map((r) => r["sound_id"]).filter((x): x is string => typeof x === "string");
  const [profiles, likes, saves, following, sounds] = await Promise.all([
    db
      .from("profiles")
      .select("id,display_name,username,avatar_url,level,closed_at")
      .in("id", authors),
    db.from("video_likes").select("video_id").eq("user_id", actor).in("video_id", ids),
    db.from("video_saves").select("video_id").eq("user_id", actor).in("video_id", ids),
    follows
      ? Promise.resolve({ data: [...follows].map((f) => ({ followed_id: f })), error: null })
      : db
          .from("follows")
          .select("followed_id")
          .eq("follower_id", actor)
          .in("followed_id", authors),
    soundIds.length
      ? import("./sounds.server").then((m) => m.soundCards(db, actor, soundIds))
      : Promise.resolve(new Map<string, SoundCard>()),
  ]);
  const people = new Map(
    (check(profiles) as Row[]).filter((p) => !p["closed_at"]).map((p) => [String(p["id"]), p]),
  );
  const liked = new Set((check(likes) as Row[]).map((l) => String(l["video_id"])));
  const saved = new Set((check(saves) as Row[]).map((l) => String(l["video_id"])));
  const follow = new Set((check(following) as Row[]).map((l) => String(l["followed_id"])));
  return rows.flatMap((r): VideoItem[] => {
    const author = people.get(String(r["author_id"]));
    if (!author) return [];
    const aid = String(author["id"]);
    return [
      {
        id: String(r["id"]),
        author: {
          id: aid,
          display_name: String(author["display_name"] ?? ""),
          username: (author["username"] as string | null) ?? null,
          avatar_url: (author["avatar_url"] as string | null) ?? null,
          level: (author["level"] as number | null) ?? null,
          following: follow.has(aid),
          is_self: aid === actor,
        },
        video_url: publicUrl(String(r["video_path"])) ?? "",
        thumb_url: publicUrl((r["thumb_path"] as string | null) ?? null),
        caption: String(r["caption"] ?? ""),
        hashtags: (r["hashtags"] as string[] | null) ?? [],
        sound_title: (r["sound_title"] as string | null) ?? null,
        duration_seconds: r["duration_seconds"] == null ? null : Number(r["duration_seconds"]),
        visibility: String(r["visibility"]),
        allow_comments: Boolean(r["allow_comments"]),
        likes_count: Number(r["likes_count"] ?? 0),
        comments_count: Number(r["comments_count"] ?? 0),
        saves_count: Number(r["saves_count"] ?? 0),
        shares_count: Number(r["shares_count"] ?? 0),
        views_count: Number(r["views_count"] ?? 0),
        liked: liked.has(String(r["id"])),
        saved: saved.has(String(r["id"])),
        created_at: String(r["created_at"]),
        sound: sounds.get(String(r["sound_id"] ?? "")) ?? null,
        media_kind: r["media_kind"] === "photos" ? "photos" : "video",
      },
    ];
  });
}

/** Whether `actor` may see video row `v`, given who they follow. */
function visible(v: Row, actor: string, follows: Set<string>, blocked: Set<string>) {
  const author = String(v["author_id"]);
  if (v["deleted_at"]) return false;
  if (author === actor) return true;
  if (blocked.has(author)) return false;
  if (v["visibility"] === "public") return true;
  return v["visibility"] === "followers" && follows.has(author);
}

function seededJitter(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

async function feed(db: Db, actor: string, data: Extract<VideoRequest, { op: "feed" }>) {
  const [blocked, follows] = await Promise.all([blockedIds(db, actor), followedIds(db, actor)]);
  const base = () => db.from("videos").select(`${VIDEO_COLUMNS},deleted_at`).is("deleted_at", null);
  let rows: Row[] = [];
  let hasMore = false;
  if (data.mode === "for_you") {
    const since = new Date(Date.now() - 1000 * 60 * 60 * 24 * 120).toISOString();
    const [candidates, seenRows] = await Promise.all([
      base()
        .eq("visibility", "public")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(500),
      db
        .from("video_views")
        .select("video_id")
        .eq("viewer_id", actor)
        .order("created_at", { ascending: false })
        .limit(400),
    ]);
    const seen = new Set((check(seenRows) as Row[]).map((r) => String(r["video_id"])));
    const now = Date.now();
    const day = new Date().toISOString().slice(0, 10);
    const ranked = (check(candidates) as Row[])
      .filter((v) => visible(v, actor, follows, blocked))
      .map((v) => ({
        v,
        score: rankScore(v as never, {
          now,
          following: follows.has(String(v["author_id"])),
          seen: seen.has(String(v["id"])),
          jitter: seededJitter(`${actor}:${day}:${String(v["id"])}`),
        }),
      }))
      .sort((a, b) => b.score - a.score);
    // Diversity: avoid the same creator twice in a row.
    const ordered: Row[] = [];
    const pool = ranked.map((r) => r.v);
    while (pool.length) {
      const last = ordered.at(-1)?.["author_id"];
      const index = pool.findIndex((v) => v["author_id"] !== last);
      ordered.push(...pool.splice(index === -1 ? 0 : index, 1));
    }
    rows = ordered.slice(data.page * PAGE, data.page * PAGE + PAGE);
    hasMore = ordered.length > data.page * PAGE + PAGE;
  } else if (data.mode === "following") {
    const ids = [...follows].filter((f) => !blocked.has(f));
    if (ids.length) {
      rows = check(
        await base()
          .in("author_id", ids.slice(0, 1000))
          .in("visibility", ["public", "followers"])
          .order("created_at", { ascending: false })
          .range(data.page * PAGE, data.page * PAGE + PAGE),
      ) as Row[];
      hasMore = rows.length > PAGE;
      rows = rows.slice(0, PAGE);
    }
  } else if (data.mode === "friends") {
    // Friends: people you follow who follow you back, newest first.
    const ids = [...follows].filter((f) => !blocked.has(f));
    const mutual = ids.length
      ? (
          check(
            await db
              .from("follows")
              .select("follower_id")
              .eq("followed_id", actor)
              .in("follower_id", ids.slice(0, 1000)),
          ) as Row[]
        ).map((r) => String(r["follower_id"]))
      : [];
    if (mutual.length) {
      rows = check(
        await base()
          .in("author_id", mutual)
          .in("visibility", ["public", "followers"])
          .order("created_at", { ascending: false })
          .range(data.page * PAGE, data.page * PAGE + PAGE),
      ) as Row[];
      hasMore = rows.length > PAGE;
      rows = rows.slice(0, PAGE);
    }
  } else if (data.mode === "user") {
    const target = data.target ?? actor;
    if (target !== actor && blocked.has(target)) return { ready: true, videos: [], hasMore: false };
    if (target !== actor && !follows.has(target)) {
      if ((await hidePrivate(db, actor, follows, [{ author_id: target }])).length === 0)
        return { ready: true, videos: [], hasMore: false, private: true };
    }
    let q = base().eq("author_id", target);
    if (target !== actor)
      q = q.in("visibility", follows.has(target) ? ["public", "followers"] : ["public"]);
    rows = check(
      await q
        .order("created_at", { ascending: false })
        .range(data.page * GRID_PAGE, data.page * GRID_PAGE + GRID_PAGE),
    ) as Row[];
    hasMore = rows.length > GRID_PAGE;
    rows = rows.slice(0, GRID_PAGE);
  } else if (data.mode === "liked" || data.mode === "saved") {
    // Liked and saved lists are private to their owner.
    const table = data.mode === "liked" ? "video_likes" : "video_saves";
    const refs = check(
      await db
        .from(table)
        .select("video_id,created_at")
        .eq("user_id", actor)
        .order("created_at", { ascending: false })
        .range(data.page * GRID_PAGE, data.page * GRID_PAGE + GRID_PAGE),
    ) as Row[];
    hasMore = refs.length > GRID_PAGE;
    const ids = refs.slice(0, GRID_PAGE).map((r) => String(r["video_id"]));
    if (ids.length) {
      const found = check(await base().in("id", ids)) as Row[];
      const byId = new Map(found.map((v) => [String(v["id"]), v]));
      rows = ids.flatMap((i) => {
        const v = byId.get(i);
        return v && visible(v, actor, follows, blocked) ? [v] : [];
      });
    }
  } else if (data.mode === "hashtag" || data.mode === "search") {
    let q = base().eq("visibility", "public");
    if (data.mode === "hashtag") {
      const tag = (data.tag ?? "").replace(/^#/, "").toLowerCase();
      if (!tag) return { ready: true, videos: [], hasMore: false };
      q = q.contains("hashtags", [tag]);
    } else {
      const term = (data.q ?? "").replace(/[%_,()\\]/g, " ").trim();
      if (!term) return { ready: true, videos: [], hasMore: false };
      // Smart: caption, sound, a hashtag, or anyone whose name or username matches.
      const tag = term.replace(/^[#@]/, "").toLowerCase();
      const authors = check(
        await db
          .from("profiles")
          .select("id")
          .is("closed_at", null)
          .or(`display_name.ilike.%${tag}%,username.ilike.%${tag}%`)
          .limit(40),
      ) as Row[];
      const parts = [`caption.ilike.%${term}%`, `sound_title.ilike.%${term}%`];
      if (/^[\p{L}\p{N}_]{1,60}$/u.test(tag)) parts.push(`hashtags.cs.{${tag}}`);
      if (authors.length)
        parts.push(`author_id.in.(${authors.map((a) => String(a["id"])).join(",")})`);
      q = q.or(parts.join(","));
    }
    rows = (
      check(
        await q
          .order("likes_count", { ascending: false })
          .order("created_at", { ascending: false })
          .range(data.page * GRID_PAGE, data.page * GRID_PAGE + GRID_PAGE),
      ) as Row[]
    ).filter((v) => visible(v, actor, follows, blocked));
    hasMore = rows.length > GRID_PAGE;
    rows = rows.slice(0, GRID_PAGE);
  } else if (data.mode === "sound") {
    // Posts that use a sound: the post it came from first ("Original"), then the most liked.
    if (!data.target) return { ready: true, videos: [], hasMore: false };
    const { soundInfo } = await import("./sounds.server");
    const info = await soundInfo(db, actor, data.target);
    if (!info) return { ready: true, videos: [], hasMore: false };
    const source = info.source_video_id;
    let q = base().eq("sound_id", data.target).in("visibility", ["public", "followers"]);
    if (source) q = q.neq("id", source);
    rows = (
      check(
        await q
          .order("likes_count", { ascending: false })
          .order("created_at", { ascending: false })
          .range(data.page * GRID_PAGE, data.page * GRID_PAGE + GRID_PAGE),
      ) as Row[]
    ).filter((v) => visible(v, actor, follows, blocked));
    hasMore = rows.length > GRID_PAGE;
    rows = rows.slice(0, GRID_PAGE);
    if (source && data.page === 0) {
      const first = (check(await base().eq("id", source).limit(1)) as Row[]).filter((v) =>
        visible(v, actor, follows, blocked),
      );
      rows = [...first, ...rows];
    }
  } else if (data.mode === "trending") {
    // The Discover grid's trending videos, in the same order, so a tap swipes through them.
    if (data.page > 0) return { ready: true, videos: [], hasMore: false };
    return { ready: true, videos: (await trending(db, actor)).videos, hasMore: false };
  } else if (data.mode === "single") {
    if (!data.video) return { ready: true, videos: [], hasMore: false };
    rows = (check(await base().eq("id", data.video).limit(1)) as Row[]).filter((v) =>
      visible(v, actor, follows, blocked),
    );
  }
  rows = await hidePrivate(db, actor, follows, rows);
  return { ready: true, videos: await hydrate(db, actor, rows), hasMore };
}

async function loadVideo(db: Db, actor: string, video: string) {
  const rows = check(
    await db
      .from("videos")
      .select("id,author_id,visibility,allow_comments,deleted_at,video_path,thumb_path")
      .eq("id", video)
      .limit(1),
  ) as Row[];
  const v = rows[0];
  if (!v) throw new Error("Video unavailable");
  const author = String(v["author_id"]);
  if (author !== actor) {
    const [blocked, follows] = await Promise.all([blockedIds(db, actor), followedIds(db, actor)]);
    if (!visible(v, actor, follows, blocked)) throw new Error("Video unavailable");
    if ((await hidePrivate(db, actor, follows, [v])).length === 0)
      throw new Error("Video unavailable");
  } else if (v["deleted_at"]) throw new Error("Video unavailable");
  return v;
}

async function notify(db: Db, actor: string, user: string, kind: string, title: string) {
  if (user === actor) return;
  const name = check(
    await db
      .from("profiles")
      .select("display_name,username,notify_social")
      .eq("id", actor)
      .single(),
  ) as Row;
  const recipient = check(
    await db.from("profiles").select("notify_social").eq("id", user).single(),
  ) as Row;
  if (recipient["notify_social"] === false) return;
  await db.from("notifications").insert({
    user_id: user,
    kind,
    title,
    body: String(name["display_name"] || name["username"] || "Kurd Tik"),
    actor_id: actor,
  });
}

async function comments(db: Db, actor: string, data: Extract<VideoRequest, { op: "comments" }>) {
  const v = await loadVideo(db, actor, data.video);
  const blocked = await blockedIds(db, actor);
  const rows = (
    check(
      await db
        .from("video_comments")
        .select("id,video_id,parent_id,author_id,body,likes_count,created_at")
        .eq("video_id", data.video)
        .is("deleted_at", null)
        .order("likes_count", { ascending: false })
        .order("created_at", { ascending: false })
        .range(data.page * 30, data.page * 30 + 30),
    ) as Row[]
  ).filter((c) => !blocked.has(String(c["author_id"])));
  const hasMore = rows.length > 30;
  const page = rows.slice(0, 30);
  const authors = [...new Set(page.map((c) => String(c["author_id"])))];
  const ids = page.map((c) => String(c["id"]));
  const [profiles, likes] = await Promise.all([
    authors.length
      ? db
          .from("profiles")
          .select("id,display_name,username,avatar_url,level,closed_at")
          .in("id", authors)
      : Promise.resolve({ data: [], error: null }),
    ids.length
      ? db
          .from("video_comment_likes")
          .select("comment_id")
          .eq("user_id", actor)
          .in("comment_id", ids)
      : Promise.resolve({ data: [], error: null }),
  ]);
  const people = new Map((check(profiles) as Row[]).map((p) => [String(p["id"]), p]));
  const liked = new Set((check(likes) as Row[]).map((l) => String(l["comment_id"])));
  return {
    ready: true,
    hasMore,
    comments: page.flatMap((c) => {
      const a = people.get(String(c["author_id"]));
      if (!a || a["closed_at"]) return [];
      return [
        {
          id: String(c["id"]),
          video_id: String(c["video_id"]),
          parent_id: (c["parent_id"] as string | null) ?? null,
          body: String(c["body"]),
          likes_count: Number(c["likes_count"] ?? 0),
          liked: liked.has(String(c["id"])),
          created_at: String(c["created_at"]),
          can_delete: String(c["author_id"]) === actor || String(v["author_id"]) === actor,
          author: {
            id: String(a["id"]),
            display_name: String(a["display_name"] ?? ""),
            username: (a["username"] as string | null) ?? null,
            avatar_url: (a["avatar_url"] as string | null) ?? null,
            level: (a["level"] as number | null) ?? null,
            is_self: String(a["id"]) === actor,
          },
        },
      ];
    }),
  };
}

async function trending(db: Db, actor: string) {
  const since = new Date(Date.now() - 1000 * 60 * 60 * 24 * 14).toISOString();
  const [blocked, recent] = await Promise.all([
    blockedIds(db, actor),
    db
      .from("videos")
      .select(`${VIDEO_COLUMNS},deleted_at`)
      .is("deleted_at", null)
      .eq("visibility", "public")
      .gte("created_at", since)
      .order("views_count", { ascending: false })
      .limit(600),
  ]);
  const rows = await hidePrivate(
    db,
    actor,
    await followedIds(db, actor),
    (check(recent) as Row[]).filter((v) => !blocked.has(String(v["author_id"]))),
  );
  const tags = new Map<string, { videos: number; views: number }>();
  for (const v of rows)
    for (const tag of (v["hashtags"] as string[] | null) ?? []) {
      const t = tags.get(tag) ?? { videos: 0, views: 0 };
      t.videos += 1;
      t.views += Number(v["views_count"] ?? 0);
      tags.set(tag, t);
    }
  const now = Date.now();
  const top = rows
    .map((v) => ({
      v,
      s: rankScore(v as never, { now, following: false, seen: false, jitter: 0.5 }),
    }))
    .sort((a, b) => b.s - a.s)
    .slice(0, 18)
    .map((r) => r.v);
  return {
    ready: true,
    hashtags: [...tags.entries()]
      .map(([tag, t]) => ({ tag, ...t }))
      .sort((a, b) => b.views + b.videos * 50 - (a.views + a.videos * 50))
      .slice(0, 20),
    videos: await hydrate(db, actor, top),
  };
}

export async function videoOperation(actor: string, data: VideoRequest) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as Db;
  const profile = check(
    await db.from("profiles").select("closed_at").eq("id", actor).single(),
  ) as Row;
  if (profile["closed_at"]) throw new Error("Account unavailable");
  try {
    return await run(db, actor, data);
  } catch (e) {
    if (e instanceof NotReady) {
      if (data.op === "feed") return { ready: false, videos: [], hasMore: false };
      if (data.op === "comments") return { ready: false, comments: [], hasMore: false };
      if (data.op === "trending") return { ready: false, hashtags: [], videos: [] };
      if (data.op === "status") return { ready: false, media: false };
      if (data.op === "sounds") return { sounds: [], hasMore: false };
      if (data.op === "sound") return { sound: null };
      if (data.op === "creator_stats") {
        const [following, followers] = await Promise.all([
          db
            .from("follows")
            .select("id", { count: "exact", head: true })
            .eq("follower_id", data.target),
          db
            .from("follows")
            .select("id", { count: "exact", head: true })
            .eq("followed_id", data.target),
        ]);
        return {
          ready: false,
          videos: 0,
          likes: 0,
          views: 0,
          following: following.count ?? 0,
          followers: followers.count ?? 0,
        };
      }
      throw new Error("Short videos are not set up yet");
    }
    throw e;
  }
}

async function run(db: Db, actor: string, data: VideoRequest) {
  switch (data.op) {
    case "status": {
      check(await db.from("videos").select("id").limit(1));
      // `media` (additive): this server can mix sounds and make photo posts (ffmpeg installed).
      const { mediaReady } = await import("./sounds.server");
      return { ready: true, media: await mediaReady() };
    }
    case "feed":
      return feed(db, actor, data);
    case "react": {
      const v = await loadVideo(db, actor, data.video);
      const table = data.action.endsWith("like") ? "video_likes" : "video_saves";
      if (data.action === "like" || data.action === "save") {
        const inserted = check(
          await db
            .from(table)
            .upsert(
              { video_id: data.video, user_id: actor },
              { onConflict: "video_id,user_id", ignoreDuplicates: true },
            )
            .select("video_id"),
        ) as Row[];
        if (data.action === "like" && inserted.length)
          await notify(db, actor, String(v["author_id"]), "video_like", "Liked your video");
      } else {
        check(await db.from(table).delete().eq("video_id", data.video).eq("user_id", actor));
      }
      const counts = check(
        await db.from("videos").select("likes_count,saves_count").eq("id", data.video).single(),
      ) as Row;
      return {
        ok: true,
        likes_count: Number(counts["likes_count"] ?? 0),
        saves_count: Number(counts["saves_count"] ?? 0),
      };
    }
    case "share":
      await loadVideo(db, actor, data.video);
      check(
        await db
          .from("video_shares")
          .insert({ video_id: data.video, user_id: actor, channel: data.channel }),
      );
      return { ok: true };
    case "view": {
      const v = await loadVideo(db, actor, data.video);
      if (String(v["author_id"]) === actor) return { ok: true };
      // One view per person and video per 30 minutes; later reports of the same visit only raise
      // its watched time and completion (the slide sends them when the video is left).
      const since = new Date(Date.now() - 1000 * 60 * 30).toISOString();
      const recent = check(
        await db
          .from("video_views")
          .select("id,watched_ms,completed")
          .eq("video_id", data.video)
          .eq("viewer_id", actor)
          .gte("created_at", since)
          .order("created_at", { ascending: false })
          .limit(1),
      ) as Row[];
      const seen = recent[0];
      if (!seen) {
        check(
          await db.from("video_views").insert({
            video_id: data.video,
            viewer_id: actor,
            watched_ms: data.watchedMs,
            completed: data.completed,
          }),
        );
      } else {
        const ms = Math.max(Number(seen["watched_ms"] ?? 0), data.watchedMs);
        const completed = Boolean(seen["completed"]) || data.completed;
        if (ms !== Number(seen["watched_ms"] ?? 0) || completed !== Boolean(seen["completed"]))
          check(
            await db
              .from("video_views")
              .update({ watched_ms: ms, completed })
              .eq("id", seen["id"] as number),
          );
      }
      return { ok: true };
    }
    case "comments":
      return comments(db, actor, data);
    case "comment": {
      const v = await loadVideo(db, actor, data.video);
      if (!v["allow_comments"]) throw new Error("Comments disabled");
      const blocked = await blockedIds(db, actor);
      if (blocked.has(String(v["author_id"]))) throw new Error("Action not permitted");
      // Only a bot could hit this: people comment as much as they like (owner's choice); a
      // script posting 60 comments in one minute is stopped. Deleted comments do not count.
      const flood = await db
        .from("video_comments")
        .select("id", { count: "exact", head: true })
        .eq("author_id", actor)
        .is("deleted_at", null)
        .gte("created_at", new Date(Date.now() - 60_000).toISOString());
      if ((flood.count ?? 0) >= 60) throw new Error("Please wait before sending another message");
      const added = await db
        .from("video_comments")
        .insert({
          video_id: data.video,
          author_id: actor,
          body: data.body,
          parent_id: data.parent ?? null,
        })
        .select("id")
        .single();
      // A blocked word (deploy/moderation/word-filter.sql): the comment is not saved.
      if (added.error?.message === "Comment filtered") throw new Error(WORDS_MESSAGE);
      const row = check(added) as Row;
      await notify(db, actor, String(v["author_id"]), "video_comment", "Commented on your video");
      return { ok: true, id: String(row["id"]) };
    }
    case "comment_delete": {
      const c = check(
        await db
          .from("video_comments")
          .select("id,author_id,video_id,videos(author_id)")
          .eq("id", data.comment)
          .single(),
      ) as Row;
      const owner = (c["videos"] as Row | null)?.["author_id"];
      if (c["author_id"] !== actor && owner !== actor) throw new Error("Action not permitted");
      check(
        await db
          .from("video_comments")
          .update({ deleted_at: new Date().toISOString() })
          .eq("id", data.comment),
      );
      return { ok: true };
    }
    case "comment_like": {
      if (data.like)
        check(
          await db
            .from("video_comment_likes")
            .upsert(
              { comment_id: data.comment, user_id: actor },
              { onConflict: "comment_id,user_id", ignoreDuplicates: true },
            ),
        );
      else
        check(
          await db
            .from("video_comment_likes")
            .delete()
            .eq("comment_id", data.comment)
            .eq("user_id", actor),
        );
      return { ok: true };
    }
    case "publish": {
      const photos = data.photos ?? [];
      const own = (p: string | null | undefined) => !p || p.startsWith(`${actor}/`);
      if (!data.videoPath === !photos.length) throw new Error("Choose a video or photos");
      if (!own(data.videoPath) || !own(data.thumbPath) || !photos.every(own))
        throw new Error("Use your own uploaded video");
      let made: {
        videoPath: string;
        durationSeconds: number | null;
        width: number | null;
        height: number | null;
        soundId: string | null;
        mediaKind: "video" | "photos";
      } = {
        videoPath: data.videoPath ?? "",
        durationSeconds: data.durationSeconds,
        width: data.width,
        height: data.height,
        soundId: null,
        mediaKind: "video",
      };
      // Every picture is looked at before anything is made or shown (src/lib/media-check.ts):
      // the video (or each photo) and its cover picture. A refused post is deleted at once.
      {
        const { checkOrRemove, storageUrl } = await import("./media-check.server");
        const uploads = [data.videoPath, data.thumbPath, ...photos].filter((p): p is string =>
          Boolean(p),
        );
        await checkOrRemove(
          db as unknown as SupabaseClient,
          actor,
          [
            ...(data.videoPath
              ? [
                  {
                    url: storageUrl("videos", data.videoPath),
                    kind: "video" as const,
                    place: "video" as const,
                  },
                ]
              : []),
            ...photos.map((p) => ({
              url: storageUrl("videos", p),
              kind: "image" as const,
              place: "photos" as const,
            })),
            ...(data.thumbPath && !photos.includes(data.thumbPath)
              ? [
                  {
                    url: storageUrl("videos", data.thumbPath),
                    kind: "image" as const,
                    place: "thumb" as const,
                  },
                ]
              : []),
          ],
          { bucket: "videos", paths: uploads },
        );
      }
      // Photos become a video and an added sound is mixed in, on this server (ffmpeg).
      if (photos.length || data.soundId) {
        const { publishMedia } = await import("./sounds.server");
        made = await publishMedia(db, actor, {
          videoPath: data.videoPath,
          photos,
          soundId: data.soundId,
          soundStartMs: data.soundStartMs,
          originalVolume: data.originalVolume,
          soundVolume: data.soundVolume,
        });
      }
      const row = check(
        await db
          .from("videos")
          .insert({
            author_id: actor,
            video_path: made.videoPath,
            thumb_path: data.thumbPath ?? photos[0] ?? null,
            caption: data.caption,
            hashtags: extractHashtags(data.caption),
            sound_title: made.soundId ? null : data.soundTitle || null,
            sound_id: made.soundId,
            media_kind: made.mediaKind,
            duration_seconds: made.durationSeconds,
            width: made.width,
            height: made.height,
            visibility: data.visibility,
            allow_comments: data.allowComments,
          })
          .select("id")
          .single(),
      ) as Row;
      // A post without an added sound gets its own sound, which others can use.
      if (!made.soundId && made.mediaKind === "video") {
        const { createOriginalSound } = await import("./sounds.server");
        await createOriginalSound(db, {
          id: String(row["id"]),
          author: actor,
          title: data.soundTitle,
          duration: made.durationSeconds,
        }).catch(() => {});
      }
      return { ok: true, id: String(row["id"]) };
    }
    case "delete": {
      const v = await loadVideo(db, actor, data.video);
      if (String(v["author_id"]) !== actor) throw new Error("Action not permitted");
      check(
        await db
          .from("videos")
          .update({ deleted_at: new Date().toISOString() })
          .eq("id", data.video),
      );
      // Its own sound stays for the other posts that use it (taken out of this post first).
      await import("./sounds.server")
        .then((m) =>
          m.beforeVideoDeleted(db, data.video, (v["video_path"] as string | null) ?? null),
        )
        .catch(() => {});
      const paths = [v["video_path"], v["thumb_path"]].filter(Boolean).map(String);
      if (paths.length) await db.storage.from("videos").remove(paths);
      return { ok: true };
    }
    case "trending":
      return trending(db, actor);
    case "sounds": {
      const { soundList } = await import("./sounds.server");
      return soundList(db, actor, data.tab, data.q ?? "", data.page);
    }
    case "sound": {
      const { soundInfo } = await import("./sounds.server");
      return { sound: await soundInfo(db, actor, data.sound) };
    }
    case "sound_save": {
      const { soundSave } = await import("./sounds.server");
      return soundSave(db, actor, data.sound, data.save);
    }
    case "sound_upload": {
      const { soundUpload } = await import("./sounds.server");
      return soundUpload(db, actor, data.path, data.title);
    }
    case "creator_stats": {
      const blocked = await blockedIds(db, actor);
      const self = data.target === actor;
      const [videos, following, followers] = await Promise.all([
        blocked.has(data.target)
          ? Promise.resolve({ data: [], error: null })
          : db
              .from("videos")
              .select("likes_count,views_count,visibility")
              .eq("author_id", data.target)
              .is("deleted_at", null)
              .limit(5000),
        db
          .from("follows")
          .select("id", { count: "exact", head: true })
          .eq("follower_id", data.target),
        db
          .from("follows")
          .select("id", { count: "exact", head: true })
          .eq("followed_id", data.target),
      ]);
      const list = (check(videos) as Row[]).filter((v) => self || v["visibility"] !== "private");
      return {
        ready: true,
        videos: list.length,
        likes: list.reduce((s, v) => s + Number(v["likes_count"] ?? 0), 0),
        views: list.reduce((s, v) => s + Number(v["views_count"] ?? 0), 0),
        following: following.count ?? 0,
        followers: followers.count ?? 0,
      };
    }
  }
}
