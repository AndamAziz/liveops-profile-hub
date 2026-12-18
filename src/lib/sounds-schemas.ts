import { z } from "zod";

const id = z.uuid();

export const soundKinds = ["original", "song", "upload"] as const;
export type SoundKind = (typeof soundKinds)[number];

/** The sound picker's tabs (search is the box above them). */
export const soundTabs = ["hot", "for_you", "saved", "recent", "search"] as const;
export type SoundTab = (typeof soundTabs)[number];

/** A song someone adds from their phone: an audio file in their own folder of the videos bucket. */
export const audioUploadPath = z
  .string()
  .trim()
  .max(260)
  .regex(
    /^[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,200}\.(mp3|m4a|aac|ogg|oga|opus|wav|webm|3gp|amr|flac|mp4)$/i,
  );

/** Phone songs: at most 25 MB (the server keeps the first 5 minutes). */
export const SOUND_UPLOAD_BYTES = 25 * 1024 * 1024;
/** Admin songs may be bigger files (WAV masters). */
export const SONG_UPLOAD_BYTES = 80 * 1024 * 1024;
/** A video can get an added sound up to this long (the server mixes it). */
export const SOUND_VIDEO_SECONDS = 180;
/** Photo posts: at most this many photos. */
export const MAX_PHOTOS = 12;
/** A photo story with a sound lasts this long. */
export const PHOTO_STORY_SECONDS = 15;
/** Photo posts: each photo shows 3.2s, with 0.5s crossfades between them. */
export const SLIDE_SECONDS = 3.2;
export const SLIDE_FADE = 0.5;

/** How long a photo post lasts (the server makes it exactly this long); one photo lasts `single`. */
export function slidesLength(count: number, single = 10) {
  if (count <= 1) return single;
  return Math.round((count * SLIDE_SECONDS - (count - 1) * SLIDE_FADE) * 1000) / 1000;
}

/** The latest a sound may start so a clip of `clipSeconds` still hears it (0 for short sounds). */
export function maxSoundStart(soundSeconds: number | null | undefined, clipSeconds: number) {
  if (!soundSeconds || !Number.isFinite(soundSeconds)) return 0;
  return Math.max(0, Math.floor(soundSeconds - Math.max(1, clipSeconds)));
}

export const soundItemSchema = z.object({
  id,
  kind: z.enum(soundKinds),
  title: z.string(),
  artist: z.string(),
  owner: z
    .object({
      id,
      name: z.string(),
      username: z.string().nullable(),
      avatar_url: z.string().nullable(),
    })
    .nullable(),
  /** Plays the sound: its m4a, or the post's own video until the server took the sound out. */
  audio_url: z.string().nullable(),
  cover_url: z.string().nullable(),
  source_video_id: id.nullable(),
  duration: z.number().nullable(),
  uses: z.number(),
  saved: z.boolean(),
});
export type SoundItem = z.infer<typeof soundItemSchema>;

export const soundListSchema = z.object({
  sounds: z.array(soundItemSchema),
  hasMore: z.boolean(),
});

/** What a post shows about its sound: the name under it and the picture on its spinning disc. */
export const soundCardSchema = z.object({
  id,
  kind: z.enum(soundKinds),
  title: z.string(),
  artist: z.string(),
  owner_name: z.string().nullable(),
  cover_url: z.string().nullable(),
  usable: z.boolean(),
});
export type SoundCard = z.infer<typeof soundCardSchema>;

/** The chosen sound in a post or story composer. */
export type SoundChoice = {
  sound: SoundItem;
  /** Where the sound starts, in milliseconds. */
  startMs: number;
};

/** Words for a sound: a song's title, or "Original sound · name" (the creator may have named it). */
export function soundName(
  s: {
    kind: SoundKind;
    title: string;
    owner_name?: string | null;
    owner?: { name: string; username: string | null } | null;
  },
  originalSound: string,
) {
  if (s.title.trim()) return s.title.trim();
  const owner = (s.owner_name?.trim() || s.owner?.name.trim() || s.owner?.username || "").trim();
  return owner ? `${originalSound} · ${owner}` : originalSound;
}

/** 0:43 style duration. */
export function soundTime(seconds: number | null | undefined) {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return "";
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Audio types the videos bucket accepts (anything else is sent as its extension's type). */
export const AUDIO_TYPES = [
  "audio/mpeg",
  "audio/mp3",
  "audio/mp4",
  "audio/m4a",
  "audio/x-m4a",
  "audio/aac",
  "audio/ogg",
  "audio/opus",
  "audio/wav",
  "audio/x-wav",
  "audio/webm",
  "audio/3gpp",
  "audio/amr",
  "audio/flac",
  "audio/x-flac",
] as const;

/** The content type an audio file is uploaded with (phones often leave it empty or odd). */
export function audioContentType(name: string, type: string) {
  const given = type.split(";")[0]!.trim().toLowerCase();
  if ((AUDIO_TYPES as readonly string[]).includes(given)) return given;
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const byExt: Record<string, string> = {
    mp3: "audio/mpeg",
    m4a: "audio/mp4",
    mp4: "audio/mp4",
    aac: "audio/aac",
    ogg: "audio/ogg",
    oga: "audio/ogg",
    opus: "audio/opus",
    wav: "audio/wav",
    webm: "audio/webm",
    "3gp": "audio/3gpp",
    amr: "audio/amr",
    flac: "audio/flac",
  };
  return byExt[ext] ?? "audio/mpeg";
}

/** The file extension an audio upload is stored with. */
export function audioExtension(name: string, type: string) {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (/^(mp3|m4a|aac|ogg|oga|opus|wav|webm|3gp|amr|flac|mp4)$/.test(ext)) return ext;
  const byType: Record<string, string> = {
    "audio/mpeg": "mp3",
    "audio/mp3": "mp3",
    "audio/mp4": "m4a",
    "audio/x-m4a": "m4a",
    "audio/aac": "aac",
    "audio/ogg": "ogg",
    "audio/opus": "opus",
    "audio/wav": "wav",
    "audio/x-wav": "wav",
    "audio/webm": "webm",
    "audio/3gpp": "3gp",
    "audio/amr": "amr",
    "audio/flac": "flac",
  };
  return byType[type.split(";")[0] ?? ""] ?? "mp3";
}

/** A song's name from its file name ("02 - Ey Reqîb.mp3" → "Ey Reqîb"). */
export function titleFromFile(name: string) {
  return name
    .replace(/\.[a-z0-9]{2,5}$/i, "")
    .replace(/[_]+/g, " ")
    .replace(/^\s*\d{1,3}\s*[-.)]\s*/, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}
