import { z } from "zod";
import { saveLinksSchema } from "./profile-links";
import { adminResellerOps, resellerOps } from "./reseller";
import { adminCashoutOps, cashoutOps } from "./cashout";
import { adminMusicOps } from "./admin-music";
import { adminWordOps } from "./word-filter";

const id = z.uuid();
export const communityProfileSchema = z
  .object({
    display_name: z.string().trim().max(80),
    bio: z.string().trim().max(500),
    username: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9_]{3,34}$/),
    avatar_url: z.url().max(2048).nullable(),
  })
  .strict();
export const alertLevel = z.enum(["all", "personalised", "none"]);
export type AlertLevel = z.infer<typeof alertLevel>;
export const followAlertsSchema = z.object({
  following: z.boolean(),
  posts: alertLevel,
  lives: alertLevel,
});
export type FollowAlerts = z.infer<typeof followAlertsSchema>;

export const communityRequestSchema = z.discriminatedUnion("op", [
  z
    .object({
      op: z.literal("directory"),
      q: z.string().trim().max(80).default(""),
      page: z.number().int().min(0).max(100000).default(0),
      feed: z
        .enum(["recommended", "popular", "following", "pk", "followers", "followed", "friends"])
        .default("recommended"),
      target: id.optional(),
    })
    .strict(),
  z.object({ op: z.literal("profile"), target: id }).strict(),
  z.object({ op: z.literal("save_profile"), profile: communityProfileSchema }).strict(),
  z
    .object({ op: z.literal("history"), page: z.number().int().min(0).max(100000).default(0) })
    .strict(),
  z.object({ op: z.literal("notifications") }).strict(),
  z.object({ op: z.literal("account") }).strict(),
  z
    .object({
      op: z.literal("privacy"),
      following: z.enum(["everyone", "followers", "only_me"]),
      followers: z.enum(["everyone", "followers", "only_me"]),
    })
    .strict(),
  z.object({ op: z.literal("private_account"), private: z.boolean() }).strict(),
  z.object({ op: z.literal("hide_level"), hide: z.boolean() }).strict(),
  /** LIVE place: the host's GPS position when they go LIVE (only the country / city is kept). */
  z
    .object({
      op: z.literal("live_place"),
      room: id,
      lat: z.number().min(-90).max(90),
      lon: z.number().min(-180).max(180),
    })
    .strict(),
  /** Blue tick: read my request, or ask the owner for it (level 69+). */
  z.object({ op: z.literal("verify_status") }).strict(),
  z.object({ op: z.literal("verify_request") }).strict(),
  z.object({ op: z.literal("blocked") }).strict(),
  /** Let someone back into all your LIVEs (host_live_unblock). */
  z.object({ op: z.literal("live_unblock"), target: id }).strict(),
  z.object({ op: z.literal("close_account"), confirmation: z.literal("DELETE") }).strict(),
  z
    .object({
      op: z.literal("social"),
      action: z.enum(["follow", "unfollow", "block", "unblock"]),
      target: id,
    })
    .strict(),
  z
    .object({
      op: z.literal("report"),
      target: id.optional(),
      room: id.optional(),
      reason: z.string().trim().min(1).max(120),
      details: z.string().trim().max(2000).default(""),
    })
    .strict()
    .refine((d) => Boolean(d.target || d.room)),
  z.object({ op: z.literal("notification_read"), id }).strict(),
  z.object({ op: z.literal("room"), room: id }).strict(),
  z.object({ op: z.literal("verified") }).strict(),
  z.object({ op: z.literal("links"), target: id }).strict(),
  /** Konkan card game: one person's level and stats, and the best players. */
  z.object({ op: z.literal("konkan_profile"), target: id }).strict(),
  z.object({ op: z.literal("konkan_top") }).strict(),
  z.object({ op: z.literal("live_rank") }).strict(),
  z
    .object({
      op: z.literal("search"),
      q: z.string().max(80),
      limit: z.number().int().min(1).max(50).default(8),
    })
    .strict(),
  z.object({ op: z.literal("save_links"), links: saveLinksSchema }).strict(),
  /** Profile cover photo (Facebook style), from the person's own avatar folder; null removes it. */
  z.object({ op: z.literal("cover"), target: id }).strict(),
  z.object({ op: z.literal("save_cover"), url: z.string().url().max(500).nullable() }).strict(),
  /** Follow lists: the Friends tab count, and removing someone from your own followers. */
  z.object({ op: z.literal("friends_count"), target: id }).strict(),
  z.object({ op: z.literal("remove_follower"), target: id }).strict(),
  /** The bell on someone's profile: which of their posts and LIVEs notify me. */
  z.object({ op: z.literal("follow_alerts"), target: id }).strict(),
  z
    .object({
      op: z.literal("set_follow_alerts"),
      target: id,
      posts: alertLevel.optional(),
      lives: alertLevel.optional(),
    })
    .strict(),
  /** One-time welcome steps for a new account (language, photo, people to follow). */
  z.object({ op: z.literal("welcome") }).strict(),
  z.object({ op: z.literal("welcome_done") }).strict(),
  z.object({ op: z.literal("live_report"), room: id }).strict(),
  z.object({ op: z.literal("live_reports") }).strict(),
  ...resellerOps,
  ...cashoutOps,
]);
export type CommunityRequest = z.infer<typeof communityRequestSchema>;
export const personSchema = z.object({
  id,
  display_name: z.string(),
  username: z.string().nullable(),
  avatar_url: z.string().nullable(),
  bio: z.string(),
  level: z.number().nullable(),
  badge_tier: z.string(),
  following: z.boolean(),
  followers_count: z.number(),
  private_account: z.boolean().default(false),
  /** This person follows the viewer (Friends / Follow back). */
  follows_you: z.boolean().default(false),
  /** Their LIVE room while they are LIVE. */
  live_room_id: z.string().nullable().default(null),
  /** Follow lists: their videos from the last 7 days the caller has not watched (additive). */
  new_posts: z.number().int().nonnegative().default(0),
});
export const directorySchema = z.object({
  self: z.object({
    id,
    display_name: z.string(),
    username: z.string().nullable(),
    avatar_url: z.string().nullable(),
    bio: z.string(),
    level: z.number().nullable(),
    total_coins_sent: z.number(),
    /** Coins that count toward the level (additive): coins sent before levels 51–69 count only up to 50. */
    level_coins: z.number().optional(),
  }),
  profiles: z.array(personSchema),
  listHidden: z.boolean().optional(),
  rooms: z.array(
    z.object({
      id,
      title: z.string(),
      host_id: id,
      created_at: z.string(),
      display_name: z.string(),
      username: z.string().nullable(),
      avatar_url: z.string().nullable(),
      level: z.number().nullable(),
      viewer_count: z.number(),
      battle_active: z.boolean(),
    }),
  ),
  serverTime: z.string(),
  /** Everyone on a LIVE right now (hosts and mic guests, additive): user → room. */
  on_stage: z
    .array(z.object({ user_id: id, room_id: id, role: z.string().default("host") }))
    .default([]),
});
export const packageSchema = z
  .object({
    id: id.optional(),
    name: z.string().trim().min(1).max(80),
    coins: z.number().int().min(1).max(1000000000),
    price_minor: z.number().int().min(1).max(1000000000),
    currency: z.string().regex(/^[A-Z]{3}$/),
    active: z.boolean(),
  })
  .strict();
export const adminCommunitySchema = z.discriminatedUnion("op", [
  z
    .object({
      op: z.enum([
        "reports",
        "audit",
        "ledger",
        "packages",
        "analytics",
        "integrations",
        "deletions",
      ]),
      page: z.number().int().min(0).max(100000).default(0),
      q: z.string().trim().max(80).default(""),
    })
    .strict(),
  z
    .object({
      op: z.literal("report_status"),
      id,
      status: z.enum(["open", "reviewed", "resolved", "dismissed"]),
    })
    .strict(),
  z.object({ op: z.literal("package_save"), values: packageSchema }).strict(),
  /** The app's share of every new LIVE gift, in percent (older gifts keep their own rate). */
  z.object({ op: z.literal("gift_fee"), rate: z.number().int().min(0).max(50) }).strict(),
  z.object({ op: z.enum(["host_grant", "host_revoke", "retry_deletion"]), id }).strict(),
  z.object({ op: z.literal("host_status"), id }).strict(),
  z.object({ op: z.enum(["verify_grant", "verify_revoke"]), id }).strict(),
  z.object({ op: z.literal("level_grant"), id, level: z.number().int().min(0).max(99) }).strict(),
  z
    .object({
      op: z.literal("coin_grant"),
      username: z
        .string()
        .trim()
        .regex(/^@?[A-Za-z0-9_]{3,34}$/),
      amount: z.number().int().min(1).max(1000000000),
      key: id,
      note: z.string().trim().max(200).default(""),
    })
    .strict(),
  z.object({ op: z.literal("end_room"), id }).strict(),
  /** Blue tick requests from level 69 members: list them, approve or decline one. */
  z.object({ op: z.literal("verify_requests") }).strict(),
  z.object({ op: z.literal("verify_decide"), id, approve: z.boolean() }).strict(),
  /** The Founder badge, chosen by the owner: list founders, give or take it by username. */
  z.object({ op: z.literal("founders") }).strict(),
  z
    .object({
      op: z.literal("founder_set"),
      username: z
        .string()
        .trim()
        .regex(/^@?[A-Za-z0-9_]{3,34}$/),
      on: z.boolean(),
    })
    .strict(),
  /** Android app notifications: Firebase status, and saving its two files (Admin → Integrations). */
  z.object({ op: z.literal("firebase") }).strict(),
  z
    .object({
      op: z.literal("firebase_save"),
      serviceAccount: z.string().min(50).max(10000),
      googleServices: z.string().min(50).max(50000),
    })
    .strict(),
  ...adminResellerOps,
  ...adminCashoutOps,
  ...adminMusicOps,
  ...adminWordOps,
]);
export type AdminCommunityRequest = z.infer<typeof adminCommunitySchema>;

const reportCount = z.coerce.number().int().nonnegative();
export const liveReportRowSchema = z.object({
  id: z.string(),
  title: z.string(),
  status: z.string(),
  started_at: z.string(),
  ended_at: z.string().nullable(),
  duration_seconds: reportCount,
  coins: reportCount,
  likes: reportCount,
  views: reportCount,
});
export const liveReportSchema = liveReportRowSchema.extend({
  gifts: reportCount,
  gifters: reportCount,
  likers: reportCount,
  peak_viewers: reportCount,
  comments: reportCount,
  shares: reportCount,
  new_followers: reportCount,
  /** Coins moved to the host from mic guests' gifts (15%) when the LIVE ended. */
  guest_share: reportCount.default(0),
  /** The app's share of the host's gifts, and what reached the host's wallet (additive). */
  app_fee: reportCount.default(0),
  /** The commission % of this LIVE's host gifts when they all used one rate (additive). */
  app_fee_rate: z.coerce.number().int().nullable().optional(),
  coins_kept: reportCount.optional(),
  top_gifters: z.array(
    z.object({
      id: z.string(),
      name: z.string().nullable(),
      username: z.string().nullable(),
      avatar_url: z.string().nullable(),
      level: z.number().nullable(),
      coins: reportCount,
    }),
  ),
});
export type LiveReport = z.infer<typeof liveReportSchema>;
export type LiveReportRow = z.infer<typeof liveReportRowSchema>;
