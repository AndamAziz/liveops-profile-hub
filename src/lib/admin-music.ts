import { z } from "zod";
import { audioUploadPath, soundKinds } from "./sounds-schemas";

const id = z.uuid();
/** A song's cover the admin uploaded to their own folder (made square and JPEG by the page). */
const coverPath = z
  .string()
  .trim()
  .max(260)
  .regex(/^[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,200}\.(jpg|jpeg|webp)$/i);

export const musicFilters = ["all", "song", "original", "upload", "hidden"] as const;
export type MusicFilter = (typeof musicFilters)[number];

/** Admin -> Music: list sounds, add a song the app may use, hide or show a sound. */
export const adminMusicOps = [
  z
    .object({
      op: z.literal("sounds_admin"),
      q: z.string().trim().max(80).default(""),
      kind: z.enum(musicFilters).default("all"),
    })
    .strict(),
  z
    .object({
      op: z.literal("sound_add"),
      audioPath: audioUploadPath,
      coverPath: coverPath.optional(),
      title: z.string().trim().min(1).max(120),
      artist: z.string().trim().max(120).default(""),
      licence: z.string().trim().max(300).default(""),
    })
    .strict(),
  z
    .object({
      op: z.literal("sound_status"),
      sound: id,
      status: z.enum(["active", "hidden"]),
      reason: z.string().trim().max(200).default(""),
      /** Also take the sound out of every post that uses it (a rights owner's complaint). */
      strip: z.boolean().default(false),
    })
    .strict(),
] as const;

export const adminSoundRowSchema = z.object({
  id,
  kind: z.enum(soundKinds),
  title: z.string(),
  artist: z.string(),
  status: z.enum(["active", "hidden"]),
  hidden_reason: z.string().nullable(),
  licence: z.string(),
  duration: z.number().nullable(),
  uses: z.number(),
  created_at: z.string(),
  owner: z.object({ id, name: z.string() }).nullable(),
  audio_url: z.string().nullable(),
  cover_url: z.string().nullable(),
  source_video_id: id.nullable(),
});
export type AdminSoundRow = z.infer<typeof adminSoundRowSchema>;
