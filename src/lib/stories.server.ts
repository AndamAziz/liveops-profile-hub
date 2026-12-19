import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  followingLiveSchema,
  storyGroupSchema,
  storyViewersSchema,
  type StoryRequest,
} from "./stories-schemas";
import { videosPublicUrl } from "./storage-url";

let lastSweep = 0;

/** A shared video's storage paths become addresses (story_feed gives paths). */
function sharedCard(v: Record<string, unknown> | null | undefined) {
  if (!v) return null;
  const url = videosPublicUrl((v["video_path"] as string | null) ?? null);
  if (!url) return null;
  return {
    video_id: v["video_id"],
    video_url: url,
    thumb_url: videosPublicUrl((v["thumb_path"] as string | null) ?? null),
    duration: v["duration"] == null ? null : Number(v["duration"]),
    width: v["width"] == null ? null : Number(v["width"]),
    height: v["height"] == null ? null : Number(v["height"]),
    author_id: v["author_id"],
    author_name: v["author_name"] ?? "",
    author_username: v["author_username"] ?? null,
    author_avatar: v["author_avatar"] ?? null,
  };
}

/** story_feed gives each story's sound with its cover as a storage path: make it an address. */
function withSoundCards(data: unknown) {
  if (!Array.isArray(data)) return data;
  for (const g of data as { stories?: Record<string, unknown>[] }[])
    for (const st of g.stories ?? []) {
      if ("shared" in st) st["shared"] = sharedCard(st["shared"] as Record<string, unknown> | null);
      const s = st["sound"] as Record<string, unknown> | null | undefined;
      if (!s) continue;
      st["sound"] = {
        id: s["id"],
        kind: s["kind"],
        title: s["title"] ?? "",
        artist: s["artist"] ?? "",
        owner_name: s["owner_name"] ?? null,
        cover_url:
          videosPublicUrl((s["cover_path"] as string | null) ?? null) ?? s["owner_avatar"] ?? null,
        usable: Boolean(s["usable"]),
      };
    }
  return data;
}

/** Removes files of stories that expired or were deleted. Runs at most once a minute. */
async function sweep(db: SupabaseClient) {
  if (Date.now() - lastSweep < 60_000) return;
  lastSweep = Date.now();
  const r = await db.rpc("story_sweep", { _limit: 100 });
  const paths = z.array(z.string()).safeParse(r.data);
  if (!r.error && paths.success && paths.data.length)
    await db.storage.from("videos").remove(paths.data);
}

export async function storyOperation(actor: string, data: StoryRequest) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // stories and their functions are newer than the generated types.
  const db = supabaseAdmin as unknown as SupabaseClient;
  if (data.op === "feed") {
    void sweep(db).catch(() => {});
    const r = await db.rpc("story_feed", {
      _actor: actor,
      ...(data.target ? { _target: data.target } : {}),
    });
    if (r.error) throw new Error("Unable to load stories");
    return { groups: z.array(storyGroupSchema).parse(withSoundCards(r.data)) };
  }
  if (data.op === "live") {
    // following_live is newer than the generated types.
    const r = await db.rpc("following_live", { _actor: actor });
    if (r.error) throw new Error("Unable to load LIVEs");
    return { live: z.array(followingLiveSchema).parse(r.data) };
  }
  if (data.op === "create") {
    if (!data.path.startsWith(`${actor}/stories/`)) throw new Error("Invalid story");
    let media: { path: string; type: "image" | "video"; soundId: string | null } = {
      path: data.path,
      type: data.type,
      soundId: null,
    };
    // The picture or video is looked at first (src/lib/media-check.ts); a refused one is deleted.
    {
      const { checkOrRemove, storageUrl } = await import("./media-check.server");
      await checkOrRemove(
        db,
        actor,
        [{ url: storageUrl("videos", data.path), kind: data.type, place: "story" }],
        { bucket: "videos", paths: [data.path] },
      );
    }
    // A sound is mixed in on this server (ffmpeg): a photo becomes a 15-second video.
    if (data.soundId) {
      const { storyMedia } = await import("./sounds.server");
      media = await storyMedia(db, actor, {
        path: data.path,
        type: data.type,
        soundId: data.soundId,
        soundStartMs: data.soundStartMs,
        originalVolume: data.originalVolume,
        soundVolume: data.soundVolume,
      });
    }
    const r = await db.rpc("story_action", {
      _actor: actor,
      _action: "create",
      _path: media.path,
      _type: media.type,
      _caption: data.caption,
    });
    if (r.error) {
      if (media.path !== data.path) await db.storage.from("videos").remove([media.path]);
      throw new Error(r.error.code === "P0001" ? "Story limit reached" : "Unable to post story");
    }
    const created = z.object({ id: z.uuid() }).parse(r.data);
    if (media.soundId)
      await db.from("stories").update({ sound_id: media.soundId }).eq("id", created.id);
    return created;
  }
  if (data.op === "like") {
    const r = await db.rpc("story_like", { _actor: actor, _story: data.story, _on: data.on });
    if (r.error) throw new Error("Story unavailable");
    return { liked: data.on };
  }
  if (data.op === "share_video") {
    const r = await db.rpc("story_share_video", {
      _actor: actor,
      _video: data.video,
      _caption: data.caption,
    });
    if (r.error)
      throw new Error(
        r.error.code === "P0001"
          ? "Story limit reached"
          : r.error.code === "22023"
            ? "Video unavailable"
            : "Unable to post story",
      );
    return z.object({ id: z.uuid(), again: z.boolean() }).parse(r.data);
  }
  const r = await db.rpc("story_action", { _actor: actor, _action: data.op, _story: data.story });
  if (r.error) throw new Error("Story unavailable");
  if (data.op === "viewers") return storyViewersSchema.parse(r.data);
  if (data.op === "delete") {
    const path = z.object({ path: z.string() }).safeParse(r.data);
    if (path.success) await db.storage.from("videos").remove([path.data.path]);
  }
  return { ok: true };
}
