import { z } from "zod";
import { soundCardSchema } from "./sounds-schemas";

const id = z.uuid();

export const storyRequestSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("feed"), target: id.optional() }).strict(),
  z.object({ op: z.literal("live") }).strict(),
  z
    .object({
      op: z.literal("create"),
      path: z
        .string()
        .regex(/^[0-9a-f-]{36}\/stories\/[A-Za-z0-9._-]{8,120}$/)
        .max(200),
      type: z.enum(["image", "video"]),
      caption: z.string().trim().max(150).default(""),
      /** A sound (additive): a photo becomes a 15s video with it, a video gets it mixed in. */
      soundId: id.optional(),
      soundStartMs: z.number().int().min(0).max(3_600_000).default(0),
      originalVolume: z.number().min(0).max(2).default(1),
      soundVolume: z.number().min(0).max(2).default(1),
    })
    .strict(),
  z.object({ op: z.enum(["view", "delete", "viewers"]), story: id }).strict(),
  /** A heart on someone's story (additive). */
  z.object({ op: z.literal("like"), story: id, on: z.boolean() }).strict(),
  /** Put a public video (yours or someone else's) on your own story (additive). */
  z
    .object({
      op: z.literal("share_video"),
      video: id,
      caption: z.string().trim().max(150).default(""),
    })
    .strict(),
]);
export type StoryRequest = z.infer<typeof storyRequestSchema>;

export const storyItemSchema = z.object({
  id,
  media_path: z.string(),
  media_type: z.enum(["image", "video"]),
  caption: z.string(),
  created_at: z.string(),
  expires_at: z.string(),
  viewed: z.boolean(),
  views: z.number().nullable().optional(),
  /** The story's sound (additive). */
  sound: soundCardSchema.nullable().optional(),
  /** Whether you liked it, and (only on your own stories) how many people did (additive). */
  liked: z.boolean().optional(),
  likes: z.number().nullable().optional(),
  /** A video shared to this story (additive): the story plays the video's own file. */
  shared: z
    .object({
      video_id: id,
      video_url: z.string(),
      thumb_url: z.string().nullable(),
      duration: z.number().nullable(),
      width: z.number().nullable().optional(),
      height: z.number().nullable().optional(),
      author_id: id,
      author_name: z.string(),
      author_username: z.string().nullable(),
      author_avatar: z.string().nullable(),
    })
    .nullable()
    .optional(),
});
export type StoryItem = z.infer<typeof storyItemSchema>;

export const storyGroupSchema = z.object({
  user_id: id,
  name: z.string(),
  username: z.string().nullable(),
  avatar_url: z.string().nullable(),
  level: z.number().nullable(),
  seen: z.boolean(),
  live_room: id.nullable(),
  stories: z.array(storyItemSchema),
});
export type StoryGroup = z.infer<typeof storyGroupSchema>;

/** Someone you follow who is on a LIVE now: hosting it, or on the mic in someone else's. */
export const followingLiveSchema = z.object({
  user_id: id,
  name: z.string(),
  username: z.string().nullable(),
  avatar_url: z.string().nullable(),
  room_id: id,
  role: z.enum(["host", "guest"]),
  host_name: z.string(),
  /** The host whose LIVE a guest is in (additive): shown behind the guest, TikTok style. */
  host_avatar: z.string().nullable().default(null),
  host_id: id.optional(),
});
export type FollowingLive = z.infer<typeof followingLiveSchema>;

export const storyViewersSchema = z.object({
  viewers: z.array(
    z.object({
      user_id: id,
      name: z.string(),
      username: z.string().nullable(),
      avatar_url: z.string().nullable(),
      level: z.number().nullable(),
      viewed_at: z.string(),
      liked: z.boolean().optional(),
    }),
  ),
  likes: z.number().optional(),
});
