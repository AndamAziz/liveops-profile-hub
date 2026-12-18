import { z } from "zod";
import { STAGE_LAYOUTS } from "./stage-layout";
import { STAGE_REACTIONS } from "./stage-reactions";
const id = z.uuid();
export const interactionSchema = z.discriminatedUnion("op", [
  z
    .object({
      op: z.literal("engage"),
      roomId: id,
      kind: z.enum(["tap", "share", "layout", "background", "feature"]),
      count: z.number().int().min(1).max(30).default(1),
      layout: z.enum(STAGE_LAYOUTS).optional(),
      /** kind "background": the host's own uploaded picture URL, or null to remove it. */
      background: z.url().max(500).nullable().optional(),
      /** kind "feature": the mic guest the host makes big (swapping places), or null for the host. */
      target: id.nullable().optional(),
    })
    .strict(),
  z
    .object({
      op: z.literal("chat"),
      roomId: id,
      body: z.string().trim().min(1).max(500),
      idempotencyKey: id,
    })
    .strict(),
  z
    .object({
      op: z.literal("control"),
      roomId: id,
      action: z.enum([
        "like",
        "unlike",
        "mute",
        "unmute",
        "block",
        "unblock",
        "hide_message",
        "moderator_add",
        "moderator_remove",
        "pin_message",
        "unpin",
        "settings",
        "comments",
        "opponent_mute",
      ]),
      targetId: id.optional(),
      messageId: id.optional(),
      minutes: z.number().int().min(1).max(1440).default(10),
      keywords: z.array(z.string().trim().min(1).max(40)).max(50).default([]),
      enabled: z.boolean().default(true),
    })
    .strict(),
  z
    .object({
      op: z.literal("guest"),
      action: z.enum(["invite", "accept", "reject", "cancel", "leave"]),
      roomId: id.optional(),
      receiverId: id.optional(),
      invitationId: id.optional(),
    })
    .strict(),
  z
    .object({
      op: z.literal("seat"),
      roomId: id,
      action: z.enum([
        "request",
        "cancel",
        "accept",
        "decline",
        "leave",
        "approve",
        "reject",
        "invite",
        "kick",
        "mute",
        "unmute",
      ]),
      targetId: id.optional(),
      media: z.enum(["audio", "video"]).default("audio"),
    })
    .strict(),
  z.object({ op: z.literal("extras"), roomId: id }).strict(),
  z.object({ op: z.literal("inbox") }).strict(),
  z.object({ op: z.literal("moderators") }).strict(),
  z
    .object({
      op: z.literal("team"),
      roomId: id,
      action: z.enum(["start", "stop"]),
      teams: z
        .array(z.object({ userId: id, team: z.union([z.literal(1), z.literal(2)]) }).strict())
        .max(11)
        .default([]),
      seconds: z.number().int().min(60).max(900).default(180),
    })
    .strict(),
  z.object({ op: z.literal("viewers"), roomId: id }).strict(),
  z.object({ op: z.literal("viewer_ranking"), roomId: id }).strict(),
  /** The stage dice game: the host or a mic guest rolls two dice (once per round). */
  z.object({ op: z.literal("dice"), roomId: id }).strict(),
  /** An emoji reaction from the host or a mic guest, shown small by their name (not stored). */
  z
    .object({
      op: z.literal("react"),
      roomId: id,
      emoji: z.enum(STAGE_REACTIONS),
      nonce: z
        .string()
        .regex(/^[a-z0-9]{1,24}$/i)
        .optional(),
    })
    .strict(),
  /** The stage Konkan card game (host and mic guests play; everyone may read the table). */
  z
    .object({
      op: z.literal("konkan"),
      roomId: id,
      action: z.enum([
        "state",
        "create",
        "join",
        "leave",
        "start",
        "stop",
        "rejoin",
        "draw",
        "take",
        "return",
        "lay",
        "add",
        "swap",
        "discard",
      ]),
      melds: z
        .array(z.array(z.number().int().min(0).max(105)).min(3).max(14))
        .min(1)
        .max(6)
        .optional(),
      meld: z.number().int().positive().optional(),
      cards: z.array(z.number().int().min(0).max(105)).min(1).max(14).optional(),
      card: z.number().int().min(0).max(105).optional(),
    })
    .strict(),
  /** A device's LIVE sound report (what it hears from each mic, how the phone plays it). */
  z
    .object({
      op: z.literal("media_report"),
      roomId: id,
      report: z
        .record(z.string().max(40), z.unknown())
        .refine((r) => JSON.stringify(r).length <= 6000, "too large"),
    })
    .strict(),
  /** Who sent coins to one person on the stage in this LIVE (tap their points). */
  z.object({ op: z.literal("recipient_gifters"), roomId: id, userId: id }).strict(),
  /** People blocked or muted in this LIVE (host, LIVE admins, app admins). */
  z.object({ op: z.literal("room_blocked"), roomId: id }).strict(),
  /** Everyone who scored for one side of a PK match (tap the supporters row). */
  z.object({ op: z.literal("battle_supporters"), battleId: id, userId: id }).strict(),
  z.object({ op: z.literal("end_room"), roomId: id }).strict(),
  z.object({ op: z.literal("preferences"), live: z.boolean(), social: z.boolean() }).strict(),
]);

/**
 * Media token request. `lastError` (additive) carries why the previous connect failed, for the
 * server log. `tab` (additive) names the page asking; with `probe` the server only answers
 * `owner` ("this" | "other" | "unknown"): whether the newest token for this account and room went
 * to that page, so a page thrown out as a duplicate knows if another page really took its place.
 */
export const mediaTokenSchema = z
  .object({
    roomId: id,
    lastError: z.string().max(300).optional(),
    tab: z
      .string()
      .regex(/^[A-Za-z0-9_-]{6,40}$/)
      .optional(),
    probe: z.literal(true).optional(),
  })
  .strict();
