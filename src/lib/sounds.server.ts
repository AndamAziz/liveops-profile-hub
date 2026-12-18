import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  PHOTO_STORY_SECONDS,
  SOUND_UPLOAD_BYTES,
  SONG_UPLOAD_BYTES,
  SOUND_VIDEO_SECONDS,
  soundCardSchema,
  soundKinds,
  type SoundCard,
  type SoundItem,
  type SoundTab,
} from "./sounds-schemas";
import { videosPublicUrl } from "./storage-url";

/**
 * Sounds: every post's own sound, songs the owner adds in Admin -> Music and songs people add
 * from their phone (deploy/sounds/sounds.sql). Reads go through service-only caller-checked
 * functions; the media work (mixing a sound into a post, photo posts, taking a post's sound out)
 * runs with ffmpeg on this server (src/lib/ffmpeg.server.ts) and the result is a normal video file,
 * so posts play the same everywhere.
 */
type Db = SupabaseClient;
type Row = Record<string, unknown>;

const PAGE = 30;
const url = videosPublicUrl;

const rawSoundSchema = z.object({
  id: z.uuid(),
  kind: z.enum(soundKinds),
  title: z.string(),
  artist: z.string(),
  owner: z
    .object({
      id: z.uuid(),
      name: z.string().nullable(),
      username: z.string().nullable(),
      avatar_url: z.string().nullable(),
    })
    .nullable(),
  audio_path: z.string().nullable(),
  cover_path: z.string().nullable(),
  source_video_id: z.uuid().nullable(),
  source_path: z.string().nullable(),
  source_thumb: z.string().nullable(),
  duration: z.coerce.number().nullable(),
  uses: z.coerce.number(),
  saved: z.boolean(),
});
type RawSound = z.infer<typeof rawSoundSchema>;

function toItem(r: RawSound): SoundItem {
  const owner = r.owner
    ? {
        id: r.owner.id,
        name: r.owner.name || r.owner.username || "",
        username: r.owner.username,
        avatar_url: r.owner.avatar_url,
      }
    : null;
  return {
    id: r.id,
    kind: r.kind,
    title: r.title,
    artist: r.artist,
    owner,
    audio_url: url(r.audio_path) ?? url(r.source_path),
    // TikTok: a song shows its cover, a person's sound shows that person's picture.
    cover_url: url(r.cover_path) ?? owner?.avatar_url ?? url(r.source_thumb),
    source_video_id: r.source_video_id,
    duration: r.duration,
    uses: r.uses,
    saved: r.saved,
  };
}

function parseSounds(data: unknown) {
  return z
    .array(z.unknown())
    .parse(data ?? [])
    .flatMap((x) => {
      const r = rawSoundSchema.safeParse(x);
      return r.success ? [toItem(r.data)] : [];
    });
}

export async function soundList(db: Db, actor: string, tab: SoundTab, q: string, page: number) {
  const r = await db.rpc("sound_feed", {
    _actor: actor,
    _tab: tab,
    _q: q,
    _limit: PAGE + 1,
    _offset: page * PAGE,
  });
  if (r.error) throw new Error("Unable to load sounds");
  const sounds = parseSounds(r.data);
  return { sounds: sounds.slice(0, PAGE), hasMore: sounds.length > PAGE };
}

export async function soundInfo(db: Db, actor: string, sound: string): Promise<SoundItem | null> {
  const r = await db.rpc("sound_info", { _actor: actor, _sound: sound });
  if (r.error) throw new Error("Unable to load the sound");
  if (!r.data) return null;
  const raw = rawSoundSchema.safeParse(r.data);
  return raw.success ? toItem(raw.data) : null;
}

export async function soundSave(db: Db, actor: string, sound: string, save: boolean) {
  const r = await db.rpc("sound_save", { _actor: actor, _sound: sound, _save: save });
  if (r.error)
    throw new Error(
      r.error.code === "P0001" ? "You saved too many sounds" : "This sound isn't available",
    );
  return { saved: save };
}

/** Sound cards for a page of posts (one query). */
export async function soundCards(db: Db, actor: string, ids: string[]) {
  const map = new Map<string, SoundCard>();
  const unique = [...new Set(ids)].slice(0, 100);
  if (!unique.length) return map;
  const r = await db.rpc("sound_cards", { _actor: actor, _ids: unique });
  if (r.error) return map;
  for (const raw of z.array(z.unknown()).parse(r.data ?? [])) {
    const c = z
      .object({
        id: z.uuid(),
        kind: z.enum(soundKinds),
        title: z.string(),
        artist: z.string(),
        owner_name: z.string().nullable(),
        owner_avatar: z.string().nullable(),
        cover_path: z.string().nullable(),
        usable: z.boolean(),
      })
      .safeParse(raw);
    if (!c.success) continue;
    const card = soundCardSchema.parse({
      id: c.data.id,
      kind: c.data.kind,
      title: c.data.title,
      artist: c.data.artist,
      owner_name: c.data.owner_name,
      cover_url: url(c.data.cover_path) ?? c.data.owner_avatar,
      usable: c.data.usable,
    });
    map.set(card.id, card);
  }
  return map;
}

async function media() {
  const m = await import("./ffmpeg.server");
  const caps = await m.mediaCaps();
  if (!caps.ok) throw new Error("Adding sounds isn't available right now. Please try again later.");
  return { m, caps };
}

/** Whether this server can mix sounds (the client hides sound tools otherwise). */
export async function mediaReady() {
  const { mediaCaps } = await import("./ffmpeg.server");
  return (await mediaCaps()).ok;
}

/** A sound the actor may use, with the file to read it from. */
async function usableSound(db: Db, actor: string, sound: string) {
  const item = await soundInfo(db, actor, sound);
  if (!item?.audio_url) throw new Error("This sound isn't available");
  return item;
}

async function upload(db: Db, path: string, file: string, contentType: string) {
  const { readFile } = await import("./ffmpeg.server");
  const body = await readFile(file);
  const r = await db.storage
    .from("videos")
    .upload(path, body, { contentType, upsert: true, cacheControl: "604800" });
  if (r.error) throw new Error("Upload failed");
}

async function remove(db: Db, paths: (string | null | undefined)[]) {
  const list = paths.filter((p): p is string => Boolean(p));
  if (list.length) await db.storage.from("videos").remove(list);
}

export type PublishMedia = {
  videoPath?: string | undefined;
  photos?: string[] | undefined;
  soundId?: string | undefined;
  soundStartMs: number;
  originalVolume: number;
  soundVolume: number;
};

/**
 * Makes the file a post is published with: a photo post becomes a video, a video with an added
 * sound gets it mixed in. The uploads it came from are removed (a photo post keeps its first
 * picture as the post's cover).
 */
export async function publishMedia(db: Db, actor: string, o: PublishMedia) {
  const { m, caps } = await media();
  const sound = o.soundId ? await usableSound(db, actor, o.soundId) : null;
  const out = `${actor}/${crypto.randomUUID()}.mp4`;
  return m.withMediaSlot(() =>
    m.withTempDir(async (dir) => {
      const file = await m.joinPath(dir, "out.mp4");
      let soundFile: string | null = null;
      if (sound?.audio_url) {
        soundFile = await m.joinPath(dir, "sound");
        await m.download(sound.audio_url, soundFile);
      }
      if (o.photos?.length) {
        const frames: string[] = [];
        for (const [i, p] of o.photos.entries()) {
          const f = await m.joinPath(dir, `p${i}.jpg`);
          await m.download(url(p)!, f, 8 * 1024 * 1024);
          frames.push(f);
        }
        const total = await m.renderSlides({
          frames,
          out: file,
          sound: soundFile
            ? { file: soundFile, startSeconds: o.soundStartMs / 1000, volume: o.soundVolume }
            : null,
          xfade: caps.xfade,
        });
        await upload(db, out, file, "video/mp4");
        await remove(db, o.photos.slice(1));
        return {
          videoPath: out,
          durationSeconds: total,
          width: 720,
          height: 1280,
          soundId: sound?.id ?? null,
          mediaKind: "photos" as const,
        };
      }
      if (!o.videoPath || !soundFile) throw new Error("Choose a video");
      const input = await m.joinPath(dir, "in");
      await m.download(url(o.videoPath)!, input);
      const info = await m.probe(input);
      if (!info.video) throw new Error("This file can't be read");
      if (info.duration > SOUND_VIDEO_SECONDS + 1)
        throw new Error("Videos with an added sound can be up to 3 minutes");
      await m.mixVideo({
        video: input,
        sound: soundFile,
        out: file,
        startSeconds: o.soundStartMs / 1000,
        originalVolume: o.originalVolume,
        soundVolume: o.soundVolume,
        duration: info.duration,
        videoHasAudio: info.audio,
        vcodec: info.vcodec,
      });
      await upload(db, out, file, "video/mp4");
      await remove(db, [o.videoPath]);
      return {
        videoPath: out,
        durationSeconds: Math.round(info.duration * 100) / 100,
        width: info.width || null,
        height: info.height || null,
        soundId: sound?.id ?? null,
        mediaKind: "video" as const,
      };
    }),
  );
}

/**
 * A story with a sound: a photo becomes a 15-second video with the sound, a video gets the sound
 * mixed in (story videos are at most 60 seconds).
 */
export async function storyMedia(
  db: Db,
  actor: string,
  o: {
    path: string;
    type: "image" | "video";
    soundId: string;
    soundStartMs: number;
    originalVolume: number;
    soundVolume: number;
  },
) {
  const { m, caps } = await media();
  const sound = await usableSound(db, actor, o.soundId);
  const out = `${actor}/stories/${crypto.randomUUID()}.mp4`;
  await m.withMediaSlot(() =>
    m.withTempDir(async (dir) => {
      const file = await m.joinPath(dir, "out.mp4");
      const soundFile = await m.joinPath(dir, "sound");
      await m.download(sound.audio_url!, soundFile);
      const input = await m.joinPath(dir, o.type === "image" ? "in.jpg" : "in");
      await m.download(url(o.path)!, input, o.type === "image" ? 12 * 1024 * 1024 : undefined);
      if (o.type === "image") {
        await m.renderSlides({
          frames: [input],
          out: file,
          sound: { file: soundFile, startSeconds: o.soundStartMs / 1000, volume: o.soundVolume },
          single: PHOTO_STORY_SECONDS,
          xfade: caps.xfade,
        });
      } else {
        const info = await m.probe(input);
        if (!info.video) throw new Error("This file can't be read");
        await m.mixVideo({
          video: input,
          sound: soundFile,
          out: file,
          startSeconds: o.soundStartMs / 1000,
          originalVolume: o.originalVolume,
          soundVolume: o.soundVolume,
          duration: Math.min(info.duration, 60),
          videoHasAudio: info.audio,
          vcodec: info.vcodec,
        });
      }
      await upload(db, out, file, "video/mp4");
    }),
  );
  await remove(db, [o.path]);
  return { path: out, type: "video" as const, soundId: sound.id };
}

/** A post's own sound: made when a post is published without an added sound. */
export async function createOriginalSound(
  db: Db,
  v: { id: string; author: string; title: string; duration: number | null },
) {
  const r = await db
    .from("sounds")
    .insert({
      kind: "original",
      title: v.title.slice(0, 120),
      owner_id: v.author,
      source_video_id: v.id,
      duration_seconds:
        v.duration != null && v.duration >= 0 && v.duration <= 900
          ? Math.round(v.duration * 100) / 100
          : null,
    })
    .select("id")
    .single();
  if (r.error) return;
  await db.from("videos").update({ sound_id: r.data.id }).eq("id", v.id);
  kickSoundJobs();
}

/**
 * Before a post's files are removed: its own sound stays (taken out of the post first) when other
 * posts use it, otherwise it goes with the post.
 */
export async function beforeVideoDeleted(db: Db, video: string, videoPath: string | null) {
  const own = await db
    .from("sounds")
    .select("id,audio_path,has_audio")
    .eq("source_video_id", video)
    .maybeSingle();
  if (own.error || !own.data) return;
  const s = own.data as { id: string; audio_path: string | null; has_audio: boolean | null };
  const others = await db
    .from("videos")
    .select("id", { count: "exact", head: true })
    .eq("sound_id", s.id)
    .neq("id", video)
    .is("deleted_at", null);
  if ((others.count ?? 0) === 0) {
    await db.from("sounds").delete().eq("id", s.id);
    await remove(db, [s.audio_path]);
    return;
  }
  let audioPath = s.audio_path;
  if (!audioPath && s.has_audio !== false && videoPath) {
    try {
      const { m } = await media();
      audioPath = await m.withMediaSlot(() =>
        m.withTempDir(async (dir) => {
          const input = await m.joinPath(dir, "in");
          const out = await m.joinPath(dir, "out.m4a");
          await m.download(url(videoPath)!, input);
          const r = await m.extractSound(input, out);
          if (!r.audio) return null;
          const path = `sounds/${s.id}.m4a`;
          await upload(db, path, out, "audio/mp4");
          return path;
        }),
      );
    } catch (e) {
      console.error("[sounds] keeping a deleted post's sound failed", e);
    }
  }
  await db
    .from("sounds")
    .update(
      audioPath
        ? { source_video_id: null, audio_path: audioPath, has_audio: true }
        : { source_video_id: null, status: "hidden", hidden_reason: "Post deleted" },
    )
    .eq("id", s.id);
}

/** A song from someone's phone (uploaded to their own folder first). */
export async function soundUpload(db: Db, actor: string, path: string, title: string) {
  if (!path.startsWith(`${actor}/`)) throw new Error("Use your own uploaded file");
  const since = new Date(Date.now() - 86_400_000).toISOString();
  const recent = await db
    .from("sounds")
    .select("id", { count: "exact", head: true })
    .eq("owner_id", actor)
    .eq("kind", "upload")
    .gte("created_at", since);
  if ((recent.count ?? 0) >= 20) {
    await remove(db, [path]);
    throw new Error("You added many songs today. Try again tomorrow.");
  }
  const id = crypto.randomUUID();
  try {
    const { m } = await media();
    const duration = await m.withMediaSlot(() =>
      m.withTempDir(async (dir) => {
        const input = await m.joinPath(dir, "in");
        const out = await m.joinPath(dir, "out.m4a");
        await m.download(url(path)!, input, SOUND_UPLOAD_BYTES + 1024);
        const r = await m.convertAudio(input, out);
        await upload(db, `sounds/${id}.m4a`, out, "audio/mp4");
        return r.duration;
      }),
    );
    const r = await db.from("sounds").insert({
      id,
      kind: "upload",
      title: title.trim().slice(0, 120),
      owner_id: actor,
      added_by: actor,
      audio_path: `sounds/${id}.m4a`,
      duration_seconds: Math.round(duration * 100) / 100,
      has_audio: true,
    });
    if (r.error) throw new Error("Unable to add the song");
  } finally {
    await remove(db, [path]);
  }
  const item = await soundInfo(db, actor, id);
  if (!item) throw new Error("Unable to add the song");
  return { sound: item };
}

// --- The background sound job -------------------------------------------------------------------

let started = false;
let running = false;
let timer: ReturnType<typeof setTimeout> | undefined;

function schedule(ms: number) {
  if (!started) return;
  clearTimeout(timer);
  timer = setTimeout(() => void tick(), ms);
  timer.unref?.();
}

/** Starts the job that takes each post's own sound out of it (new posts and older ones). */
export function startSoundJobs() {
  if (started) return;
  started = true;
  schedule(8_000);
}

/** A new post: look for work soon. */
export function kickSoundJobs() {
  if (started && !running) schedule(2_000);
}

async function tick() {
  if (running) return;
  running = true;
  let next = 60_000;
  try {
    const m = await import("./ffmpeg.server");
    if (!(await m.mediaCaps()).ok) {
      next = 600_000;
      return;
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as unknown as Db;
    await db.rpc("sound_backfill");
    if (!m.mediaSlotFree()) {
      next = 5_000;
      return;
    }
    const job = await db.rpc("sound_claim_job");
    if (job.error || !job.data) return;
    const j = job.data as { id: string; video_path: string | null; deleted: boolean };
    await extractOriginal(db, j);
    next = 1_500;
  } catch (e) {
    console.error("[sounds] job failed", e);
    next = 30_000;
  } finally {
    running = false;
    schedule(next);
  }
}

async function extractOriginal(
  db: Db,
  j: { id: string; video_path: string | null; deleted: boolean },
) {
  if (j.deleted || !j.video_path) {
    await db.from("sounds").update({ has_audio: false }).eq("id", j.id);
    return;
  }
  const m = await import("./ffmpeg.server");
  await m.withMediaSlot(() =>
    m.withTempDir(async (dir) => {
      const input = await m.joinPath(dir, "in");
      const out = await m.joinPath(dir, "out.m4a");
      await m.download(url(j.video_path)!, input);
      const r = await m.extractSound(input, out);
      const duration = r.duration > 0 ? Math.round(Math.min(r.duration, 900) * 100) / 100 : null;
      if (!r.audio) {
        await db
          .from("sounds")
          .update({ has_audio: false, ...(duration ? { duration_seconds: duration } : {}) })
          .eq("id", j.id);
        return;
      }
      const path = `sounds/${j.id}.m4a`;
      await upload(db, path, out, "audio/mp4");
      await db
        .from("sounds")
        .update({
          has_audio: true,
          audio_path: path,
          ...(duration ? { duration_seconds: duration } : {}),
        })
        .eq("id", j.id);
    }),
  );
}

// --- Admin -> Music -----------------------------------------------------------------------------

const adminSoundSchema = z.object({
  id: z.uuid(),
  kind: z.enum(soundKinds),
  title: z.string(),
  artist: z.string(),
  status: z.enum(["active", "hidden"]),
  hidden_reason: z.string().nullable(),
  licence: z.string(),
  audio_path: z.string().nullable(),
  cover_path: z.string().nullable(),
  source_path: z.string().nullable(),
  source_video_id: z.uuid().nullable(),
  duration: z.coerce.number().nullable(),
  has_audio: z.boolean().nullable(),
  created_at: z.string(),
  owner: z
    .object({ id: z.uuid(), name: z.string().nullable(), username: z.string().nullable() })
    .nullable(),
  uses: z.coerce.number(),
});

export async function adminSounds(db: Db, actor: string, q: string, kind: string) {
  const r = await db.rpc("admin_sounds", { _actor: actor, _q: q, _kind: kind });
  if (r.error) throw new Error("Unable to load sounds");
  return {
    sounds: z
      .array(z.unknown())
      .parse(r.data ?? [])
      .flatMap((x) => {
        const s = adminSoundSchema.safeParse(x);
        if (!s.success) return [];
        return [
          {
            id: s.data.id,
            kind: s.data.kind,
            title: s.data.title,
            artist: s.data.artist,
            status: s.data.status,
            hidden_reason: s.data.hidden_reason,
            licence: s.data.licence,
            duration: s.data.duration,
            uses: s.data.uses,
            created_at: s.data.created_at,
            owner: s.data.owner
              ? { id: s.data.owner.id, name: s.data.owner.name || s.data.owner.username || "" }
              : null,
            audio_url: url(s.data.audio_path) ?? url(s.data.source_path),
            cover_url: url(s.data.cover_path),
            source_video_id: s.data.source_video_id,
          },
        ];
      }),
  };
}

/** A song the owner adds: the audio (and an optional cover) were uploaded to the admin's folder. */
export async function adminSoundAdd(
  db: Db,
  actor: string,
  o: {
    audioPath: string;
    coverPath?: string | undefined;
    title: string;
    artist: string;
    licence: string;
  },
) {
  if (!o.audioPath.startsWith(`${actor}/`) || (o.coverPath && !o.coverPath.startsWith(`${actor}/`)))
    throw new Error("Use your own uploaded file");
  const { m } = await media();
  const id = crypto.randomUUID();
  let coverPath: string | null = null;
  try {
    const duration = await m.withMediaSlot(() =>
      m.withTempDir(async (dir) => {
        const input = await m.joinPath(dir, "in");
        const out = await m.joinPath(dir, "out.m4a");
        await m.download(url(o.audioPath)!, input, SONG_UPLOAD_BYTES + 1024);
        const r = await m.convertAudio(input, out);
        await upload(db, `sounds/${id}.m4a`, out, "audio/mp4");
        return r.duration;
      }),
    );
    if (o.coverPath) {
      const ext = o.coverPath.toLowerCase().endsWith(".webp") ? "webp" : "jpg";
      coverPath = `sounds/${id}-cover.${ext}`;
      const c = await db.storage.from("videos").copy(o.coverPath, coverPath);
      if (c.error) coverPath = null;
    }
    const r = await db.rpc("admin_sound_add", {
      _actor: actor,
      _id: id,
      _title: o.title,
      _artist: o.artist,
      _licence: o.licence,
      _audio_path: `sounds/${id}.m4a`,
      _cover_path: coverPath,
      _duration: Math.round(duration * 100) / 100,
    });
    if (r.error) {
      await remove(db, [`sounds/${id}.m4a`, coverPath]);
      throw new Error(r.error.code === "22023" ? "Add a title" : "Unable to add the song");
    }
  } finally {
    await remove(db, [o.audioPath, o.coverPath]);
  }
  return { id };
}

/**
 * Hide or show a sound. With `strip`, the posts that use it also lose their sound (the picture
 * stays): what a rights owner asks for when they complain.
 */
export async function adminSoundStatus(
  db: Db,
  actor: string,
  o: { sound: string; status: "active" | "hidden"; reason: string; strip: boolean },
) {
  const r = await db.rpc("admin_sound_status", {
    _actor: actor,
    _sound: o.sound,
    _status: o.status,
    _reason: o.reason,
  });
  if (r.error) throw new Error("Unable to save");
  const out = z.object({ status: z.string(), videos: z.coerce.number() }).parse(r.data);
  if (o.status === "hidden" && o.strip) void stripPosts(db, o.sound).catch(() => {});
  return { ...out, stripping: o.status === "hidden" && o.strip };
}

async function stripPosts(db: Db, sound: string) {
  const { m } = await media();
  const rows = await db
    .from("videos")
    .select("id,author_id,video_path")
    .eq("sound_id", sound)
    .is("deleted_at", null)
    .limit(500);
  let done = 0;
  for (const v of (rows.data ?? []) as Row[]) {
    const path = String(v["video_path"] ?? "");
    if (!path || path.endsWith("-nosound.mp4")) continue;
    try {
      const next = `${String(v["author_id"])}/${crypto.randomUUID()}-nosound.mp4`;
      await m.withMediaSlot(() =>
        m.withTempDir(async (dir) => {
          const input = await m.joinPath(dir, "in");
          const out = await m.joinPath(dir, "out.mp4");
          await m.download(url(path)!, input);
          await m.stripAudio(input, out);
          await upload(db, next, out, "video/mp4");
        }),
      );
      await db.from("videos").update({ video_path: next }).eq("id", String(v["id"]));
      await remove(db, [path]);
      done += 1;
    } catch (e) {
      console.error("[sounds] taking the sound out of a post failed", e);
    }
  }
  const own = await db.from("sounds").select("audio_path").eq("id", sound).maybeSingle();
  console.info(`[sounds] sound ${sound} taken out of ${done} posts`);
  return { done, audio: (own.data as Row | null)?.["audio_path"] ?? null };
}
