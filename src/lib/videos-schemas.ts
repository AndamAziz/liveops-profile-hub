import { z } from "zod";
import { audioUploadPath, MAX_PHOTOS, soundCardSchema, soundTabs } from "./sounds-schemas";

const id = z.uuid();
const page = z.number().int().min(0).max(10000).default(0);

/** Storage object path inside the public `videos` bucket: `<user id>/<file>`. */
const objectPath = z
  .string()
  .trim()
  .min(3)
  .max(512)
  .regex(/^[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,200}$/);

export const feedModes = [
  "for_you",
  "following",
  "user",
  "friends",
  "liked",
  "saved",
  "hashtag",
  "search",
  "single",
  "trending",
  "sound",
] as const;
export type FeedMode = (typeof feedModes)[number];

export const videoRequestSchema = z.discriminatedUnion("op", [
  z
    .object({
      op: z.literal("feed"),
      mode: z.enum(feedModes).default("for_you"),
      page,
      target: id.optional(),
      tag: z.string().trim().max(60).optional(),
      q: z.string().trim().max(80).optional(),
      video: id.optional(),
    })
    .strict(),
  z.object({ op: z.literal("status") }).strict(),
  z
    .object({
      op: z.literal("react"),
      video: id,
      action: z.enum(["like", "unlike", "save", "unsave"]),
    })
    .strict(),
  z
    .object({
      op: z.literal("share"),
      video: id,
      channel: z.enum(["copy", "native", "whatsapp", "telegram", "facebook", "x", "other"]),
    })
    .strict(),
  z
    .object({
      op: z.literal("view"),
      video: id,
      watchedMs: z.number().int().min(0).max(3_600_000),
      completed: z.boolean(),
    })
    .strict(),
  z.object({ op: z.literal("comments"), video: id, page }).strict(),
  z
    .object({
      op: z.literal("comment"),
      video: id,
      body: z.string().trim().min(1).max(500),
      parent: id.optional(),
    })
    .strict(),
  z.object({ op: z.literal("comment_delete"), comment: id }).strict(),
  z
    .object({
      op: z.literal("comment_like"),
      comment: id,
      like: z.boolean(),
    })
    .strict(),
  z
    .object({
      op: z.literal("publish"),
      /** The uploaded video; a photo post sends `photos` instead. */
      videoPath: objectPath.optional(),
      /** A photo post: pictures the phone laid out as 720x1280, made into a video by the server. */
      photos: z.array(objectPath).min(1).max(MAX_PHOTOS).optional(),
      thumbPath: objectPath.nullable(),
      caption: z.string().trim().max(2200).default(""),
      soundTitle: z.string().trim().max(120).default(""),
      durationSeconds: z.number().min(0).max(900).nullable(),
      width: z.number().int().min(1).max(8192).nullable(),
      height: z.number().int().min(1).max(8192).nullable(),
      visibility: z.enum(["public", "followers", "private"]).default("public"),
      allowComments: z.boolean().default(true),
      /** An added sound (from the picker or "Use sound"), mixed in by the server. */
      soundId: id.optional(),
      soundStartMs: z.number().int().min(0).max(3_600_000).default(0),
      originalVolume: z.number().min(0).max(2).default(1),
      soundVolume: z.number().min(0).max(2).default(1),
    })
    .strict(),
  z.object({ op: z.literal("delete"), video: id }).strict(),
  z
    .object({
      op: z.literal("sounds"),
      tab: z.enum(soundTabs).default("for_you"),
      q: z.string().trim().max(80).optional(),
      page,
    })
    .strict(),
  z.object({ op: z.literal("sound"), sound: id }).strict(),
  z.object({ op: z.literal("sound_save"), sound: id, save: z.boolean() }).strict(),
  z
    .object({
      op: z.literal("sound_upload"),
      path: audioUploadPath,
      title: z.string().trim().max(120).default(""),
    })
    .strict(),
  z.object({ op: z.literal("trending") }).strict(),
  z.object({ op: z.literal("creator_stats"), target: id }).strict(),
]);
export type VideoRequest = z.infer<typeof videoRequestSchema>;

export const videoAuthorSchema = z.object({
  id,
  display_name: z.string(),
  username: z.string().nullable(),
  avatar_url: z.string().nullable(),
  level: z.number().nullable(),
  following: z.boolean(),
  is_self: z.boolean(),
});

export const videoItemSchema = z.object({
  id,
  author: videoAuthorSchema,
  video_url: z.string(),
  thumb_url: z.string().nullable(),
  caption: z.string(),
  hashtags: z.array(z.string()),
  sound_title: z.string().nullable(),
  duration_seconds: z.number().nullable(),
  visibility: z.string(),
  allow_comments: z.boolean(),
  likes_count: z.number(),
  comments_count: z.number(),
  saves_count: z.number(),
  shares_count: z.number(),
  views_count: z.number(),
  liked: z.boolean(),
  saved: z.boolean(),
  created_at: z.string(),
  /** The post's sound (additive): its name, disc picture and whether it can be used. */
  sound: soundCardSchema.nullable().optional(),
  /** "photos" for a photo post (made into a video by the server). */
  media_kind: z.enum(["video", "photos"]).optional(),
});
export type VideoItem = z.infer<typeof videoItemSchema>;

export const feedResponseSchema = z.object({
  ready: z.boolean(),
  videos: z.array(videoItemSchema),
  hasMore: z.boolean(),
  /** The account is private and the viewer does not follow it. */
  private: z.boolean().optional(),
});
export type FeedResponse = z.infer<typeof feedResponseSchema>;

export const commentSchema = z.object({
  id,
  video_id: id,
  parent_id: id.nullable(),
  body: z.string(),
  likes_count: z.number(),
  liked: z.boolean(),
  created_at: z.string(),
  can_delete: z.boolean(),
  author: videoAuthorSchema.omit({ following: true }),
});
export type VideoComment = z.infer<typeof commentSchema>;

export const commentsResponseSchema = z.object({
  ready: z.boolean(),
  comments: z.array(commentSchema),
  hasMore: z.boolean(),
});

export const trendingSchema = z.object({
  ready: z.boolean(),
  hashtags: z.array(z.object({ tag: z.string(), videos: z.number(), views: z.number() })),
  videos: z.array(videoItemSchema),
});

export const creatorStatsSchema = z.object({
  ready: z.boolean(),
  videos: z.number(),
  likes: z.number(),
  views: z.number(),
  following: z.number(),
  followers: z.number(),
});

/** Hashtags are extracted on the server from the caption so clients cannot inject arbitrary tags. */
export function extractHashtags(caption: string) {
  const tags = new Set<string>();
  for (const match of caption.matchAll(/#([\p{L}\p{N}_]{1,50})/gu)) {
    const tag = match[1]?.toLowerCase();
    if (tag) tags.add(tag);
    if (tags.size >= 30) break;
  }
  return [...tags];
}

/** Engagement-weighted, time-decayed ranking used by the For You feed. */
export function rankScore(
  v: {
    likes_count: number;
    comments_count: number;
    shares_count: number;
    saves_count: number;
    views_count: number;
    created_at: string;
  },
  options: { now: number; following: boolean; seen: boolean; jitter: number },
) {
  const hours = Math.max(0, (options.now - Date.parse(v.created_at)) / 3_600_000);
  const engagement =
    1 +
    v.likes_count * 2 +
    v.comments_count * 3 +
    v.shares_count * 4 +
    v.saves_count * 3 +
    v.views_count * 0.05;
  const affinity = options.following ? 1.6 : 1;
  const freshness = options.seen ? 0.25 : 1;
  return (
    ((engagement * affinity * freshness) / Math.pow(hours + 2, 1.2)) * (0.85 + options.jitter * 0.3)
  );
}
