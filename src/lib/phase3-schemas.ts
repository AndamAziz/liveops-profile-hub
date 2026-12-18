import { z } from "zod";

export const battleCreateSchema = z
  .object({
    roomA: z.uuid(),
    roomB: z.uuid(),
    duration: z.number().int().min(60).max(1800).default(300),
  })
  .strict()
  .refine((v) => v.roomA !== v.roomB, "Choose two different rooms.");
export const roomActionSchema = z
  .object({
    roomId: z.uuid(),
    action: z.enum(["join", "heartbeat", "leave", "chat"]),
    body: z.string().trim().min(1).max(500).optional(),
  })
  .strict()
  .refine((v) => v.action !== "chat" || Boolean(v.body), "Message required.");
export const moderationSchema = z
  .object({
    userId: z.uuid(),
    action: z.enum(["mute", "ban", "unban"]),
    reason: z.string().trim().min(1).max(1000),
    minutes: z.number().int().min(1).max(1440).default(10),
  })
  .strict();
export const roomCreateSchema = z.object({ title: z.string().trim().min(1).max(120) }).strict();
export const stopBattleSchema = z.object({ battleId: z.uuid() }).strict();
export const liveEventNames = [
  "battle_invited",
  "battle_accepted",
  "battle_declined",
  "battle_expired",
  "battle_started",
  "score_updated",
  "supporters_updated",
  "victory_lap_started",
  "battle_ended",
  "gift_sent",
  "battle_connected",
  "match_requested",
  "match_declined",
  "likes_updated",
  "dice_rolled",
  "konkan",
  "stage_react",
  "mod_action",
] as const;
export const hostBattleActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("invite"), roomId: z.uuid(), targetRoomId: z.uuid() }).strict(),
  z.object({ action: z.literal("queue_join"), roomId: z.uuid() }).strict(),
  z.object({ action: z.literal("queue_leave") }).strict(),
  z.object({ action: z.enum(["accept", "decline"]), battleId: z.uuid() }).strict(),
  z
    .object({
      action: z.enum(["match_decline", "disconnect", "forfeit"]),
      battleId: z.uuid(),
    })
    .strict(),
  // Start (or agree to) a match. With four hosts the first request may pick 2 vs 2 ("teams")
  // and the requester's partner (their room); everyone else just agrees.
  z
    .object({
      action: z.literal("match_request"),
      battleId: z.uuid(),
      format: z.enum(["solo", "teams"]).optional(),
      partnerRoomId: z.uuid().optional(),
    })
    .strict(),
  // Invite one more host (up to four) into a side-by-side connection.
  z.object({ action: z.literal("add_host"), battleId: z.uuid(), targetRoomId: z.uuid() }).strict(),
  // A host outside asks a host of a connection (or a running match) to let them join.
  z
    .object({ action: z.literal("join_request"), roomId: z.uuid(), targetRoomId: z.uuid() })
    .strict(),
  // The invited host (or, for a request, the PK host asked) answers; the sender may take it back.
  z
    .object({
      action: z.enum(["join_accept", "join_decline", "join_cancel"]),
      inviteId: z.uuid(),
    })
    .strict(),
]);
export const battleSettingsSchema = z
  .object({
    battle_seconds: z.number().int().min(60).max(1800),
    victory_seconds: z.number().int().min(1).max(300),
    booster_enabled: z.boolean(),
  })
  .strict();
const supporter = z.object({
  user_id: z.uuid(),
  name: z.string(),
  level: z.number().nullable(),
  badge_tier: z.string(),
  avatar_url: z.string().nullable().default(null),
  points: z.number(),
});
const participant = z.object({
  id: z.uuid(),
  user_id: z.uuid(),
  room_id: z.uuid(),
  score: z.number(),
  /** Place in the connection (1–4, join order); older battles may not have one. */
  seat: z.number().nullable().default(null),
  /** 2 vs 2 only: 1 or 2. */
  team: z.number().nullable().default(null),
  /** Final place once the match is over (1–4; both winners of a 2 vs 2 are 1). */
  rank: z.number().nullable().default(null),
  created_at: z.string().optional(),
  name: z.string(),
  level: z.number().nullable(),
  badge_tier: z.string(),
  /** Lifetime match wins (on points, or because the other host gave up). */
  wins: z.number().default(0),
  /** Matches won in a row (a loss or draw starts again from 0), shown as WIN ×N. */
  streak: z.number().default(0),
  /** This host has already had a gift in this match (the first one may count ×3). */
  first_gift: z.boolean().default(false),
  avatar_url: z.string().nullable().default(null),
  /** That host's LIVE background picture (shown on their side while the camera is off). */
  background_url: z.string().nullable().default(null),
  top_supporters: z.array(supporter).max(3),
  /** This host's mic guests, so the other room shows who is on the mic (additive). */
  guests: z
    .array(
      z.object({
        user_id: z.uuid(),
        name: z.string(),
        avatar_url: z.string().nullable(),
        host_muted: z.boolean(),
        /** Coins this guest has received in their room's LIVE (additive). */
        coins: z.number().optional(),
      }),
    )
    .default([]),
});
export const battleSnapshotSchema = z.object({
  id: z.uuid(),
  created_by: z.uuid(),
  status: z.string(),
  phase: z.enum([
    "invited",
    "declined",
    "expired",
    "connected",
    "countdown",
    "active",
    "victory_lap",
    "ended",
    "stopped",
  ]),
  starts_at: z.string().nullable(),
  ends_at: z.string().nullable(),
  victory_ends_at: z.string().nullable(),
  invitation_expires_at: z.string().nullable(),
  accepted_at: z.string().nullable(),
  winner_id: z.string().nullable(),
  result: z.string().nullable(),
  battle_seconds: z.number(),
  victory_seconds: z.number(),
  booster_enabled: z.boolean(),
  /** Until when a host's first gift counts ×3 (30s into the match; null without the booster). */
  boost_ends_at: z.string().nullable().default(null),
  /** The mid-match boost: 30s from 2 minutes in; the multiplier (2, 3 or 5, chosen by the
   * server from the scores so far) is null until the window opens. Score points only. */
  boost: z
    .object({
      startsAt: z.string(),
      endsAt: z.string(),
      multiplier: z.number().nullable().default(null),
    })
    .nullable()
    .catch(null)
    .default(null),
  link_mode: z.enum(["match", "connect"]).default("match"),
  match_requested_by: z.string().nullable().default(null),
  match_requested_at: z.string().nullable().default(null),
  /** solo: everyone for themselves (1 vs 1 with two hosts); teams: 2 vs 2. */
  format: z.enum(["solo", "teams"]).catch("solo").default("solo"),
  /** The pending match request: its format, the requester's partner and who agreed so far. */
  match_format: z.enum(["solo", "teams"]).nullable().catch(null).default(null),
  match_partner: z.string().nullable().default(null),
  match_ready: z.array(z.string()).default([]),
  winning_team: z.number().nullable().default(null),
  serverTime: z.string(),
  participants: z.array(participant),
  /** Hosts invited into this connection who have not answered yet. */
  invites: z
    .array(
      z.object({
        id: z.uuid(),
        user_id: z.uuid(),
        room_id: z.uuid(),
        invited_by: z.uuid(),
        /** "invite": the PK asked this host to join; "request": this host asked to join. */
        direction: z.enum(["invite", "request"]).catch("invite").default("invite"),
        expires_at: z.string(),
        name: z.string(),
        avatar_url: z.string().nullable(),
      }),
    )
    .default([]),
});
export const liveSnapshotSchema = z.object({
  serverTime: z.string(),
  eventCursor: z.number(),
  room: z.object({ id: z.uuid(), title: z.string(), status: z.string(), host_id: z.uuid() }),
  viewerCount: z.number(),
  battle: battleSnapshotSchema.nullable(),
  messages: z.array(
    z.object({
      id: z.uuid(),
      user_id: z.uuid(),
      name: z.string(),
      username: z.string().nullable().optional(),
      avatar_url: z.string().nullable().optional(),
      level: z.number().nullable(),
      badge_tier: z.string(),
      body: z.string(),
      created_at: z.string(),
    }),
  ),
});
export type LiveSnapshot = z.infer<typeof liveSnapshotSchema>;
