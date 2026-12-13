import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { authenticatedApi } from "./community-queries";
import { battleSnapshotSchema } from "./phase3-schemas";

export const SEAT_CAPACITY = 10;

export const seatSchema = z.object({
  id: z.uuid(),
  user_id: z.uuid(),
  status: z.enum(["requested", "invited", "active", "ended", "rejected", "cancelled"]),
  media: z.enum(["audio", "video"]),
  host_muted: z.boolean(),
  expires_at: z.string().nullable(),
  created_at: z.string(),
  name: z.string(),
  username: z.string().nullable(),
  avatar_url: z.string().nullable(),
  level: z.number().nullable(),
  /** The guest's own picture behind them while their camera is off (additive). */
  background: z.string().nullable().default(null),
});
export type Seat = z.infer<typeof seatSchema>;

const gifterSchema = z.object({
  user_id: z.uuid(),
  name: z.string(),
  avatar_url: z.string().nullable(),
  level: z.number().nullable(),
  coins: z.number(),
  /** gifters_here (viewer ranking): likes in this LIVE and seconds watched (additive). */
  likes: z.coerce.number().default(0),
  watch_seconds: z.coerce.number().default(0),
});

export const roomExtrasSchema = z.object({
  capacity: z.number(),
  following: z.boolean(),
  /** The host follows the viewer (Follow back). */
  follows_you: z.boolean().default(false),
  seats: z.array(seatSchema),
  /** Gifts each person has sent in this LIVE, keyed by user id. */
  gift_counts: z.record(z.string(), z.number()).default({}),
  /** Mic guests the viewer follows (their tile shows no "+"). */
  followed: z.array(z.string()).default([]),
  /** Coins each person (host or mic guest) has received in this LIVE, keyed by user id. */
  received: z.record(z.string(), z.number()).default({}),
  gifters: z.array(gifterSchema),
  /** The top gifters still watching (header circles leave with the viewer). */
  gifters_here: z.array(gifterSchema).default([]),
});
export type RoomExtras = z.infer<typeof roomExtrasSchema>;

/** Seats, top gifters and follow state. Shares the room key prefix so room broadcasts refresh it. */
export const roomExtrasQuery = (roomId: string) =>
  queryOptions({
    queryKey: ["community-room", roomId, "extras"],
    queryFn: async () =>
      roomExtrasSchema.parse(await authenticatedApi("live/interactions", { op: "extras", roomId })),
    refetchInterval: 15000,
  });

export const pkInboxSchema = z.object({
  serverTime: z.string(),
  queue: z.object({ room_id: z.uuid(), expires_at: z.string() }).passthrough().nullable(),
  battles: z.array(battleSnapshotSchema),
  /**
   * Invitations to join a LIVE with hosts already connected ("invite"), and hosts outside asking
   * this host to let them join the PK ("request"); `from_id` is whoever sent it.
   */
  joinInvites: z
    .array(
      z.object({
        id: z.uuid(),
        battle_id: z.uuid(),
        room_id: z.uuid(),
        expires_at: z.string(),
        invited_by: z.uuid(),
        direction: z.enum(["invite", "request"]).catch("invite").default("invite"),
        from_id: z.uuid().optional(),
        name: z.string(),
        avatar_url: z.string().nullable(),
        level: z.number().nullable(),
        hosts: z.array(
          z.object({ user_id: z.uuid(), name: z.string(), avatar_url: z.string().nullable() }),
        ),
      }),
    )
    .default([]),
  /** This host's own open request to join someone's PK. */
  joinRequest: z
    .object({
      id: z.uuid(),
      room_id: z.uuid(),
      expires_at: z.string(),
      to_id: z.uuid(),
      name: z.string(),
      avatar_url: z.string().nullable(),
    })
    .nullable()
    .catch(null)
    .default(null),
});
export type PkInbox = z.infer<typeof pkInboxSchema>;

/** At most this many hosts share one LIVE connection (and one match). */
export const PK_MAX_HOSTS = 4;

/** An open invitation to join hosts who are already LIVE together (3 or 4 hosts). */
export function pkJoinInvite(
  inbox: PkInbox | undefined,
  now: number,
  direction: "invite" | "request" = "invite",
) {
  const skew = inbox ? Date.parse(inbox.serverTime) - now : 0;
  return (inbox?.joinInvites ?? []).find(
    (i) => i.direction === direction && Date.parse(i.expires_at) > now + skew,
  );
}

/** This host's own open request to join someone's PK, while it lasts. */
export function pkJoinRequestOut(inbox: PkInbox | undefined, now: number) {
  const skew = inbox ? Date.parse(inbox.serverTime) - now : 0;
  const r = inbox?.joinRequest;
  return r && Date.parse(r.expires_at) > now + skew ? r : null;
}

export const pkInboxQuery = (enabled: boolean) =>
  queryOptions({
    queryKey: ["community-inbox", "pk"],
    queryFn: async () => pkInboxSchema.parse(await authenticatedApi("pk-battles")),
    enabled,
    // PK invites and requests arrive at once on the host channel; this is only the fallback.
    refetchInterval: enabled ? 10000 : false,
  });

export const pkCandidateSchema = z.object({
  room_id: z.uuid(),
  title: z.string(),
  host_id: z.uuid(),
  name: z.string(),
  username: z.string().nullable(),
  avatar_url: z.string().nullable(),
  level: z.number().nullable(),
  viewers: z.number(),
  following: z.boolean(),
  /** Hosts already together in this host's PK (0 when none): a request asks to join them. */
  pk_hosts: z.number().default(0),
  pk_phase: z.string().nullable().default(null),
});
export type PkCandidate = z.infer<typeof pkCandidateSchema>;

export const pkCandidatesQuery = (enabled: boolean) =>
  queryOptions({
    queryKey: ["community-inbox", "pk-candidates"],
    queryFn: async () =>
      z
        .object({ hosts: z.array(pkCandidateSchema) })
        .parse(await authenticatedApi("pk-battles?candidates=1")).hosts,
    enabled,
    refetchInterval: enabled ? 8000 : false,
  });

/** Phases that put both hosts on screen: a connection without a match, or a match. */
export const ACTIVE_BATTLE_PHASES = ["connected", "countdown", "active", "victory_lap"] as const;

export type SeatAction =
  | "request"
  | "cancel"
  | "accept"
  | "decline"
  | "leave"
  | "approve"
  | "reject"
  | "invite"
  | "kick"
  | "mute"
  | "unmute";

export function seatAction(
  roomId: string,
  action: SeatAction,
  extra: { targetId?: string; media?: "audio" | "video" } = {},
) {
  return authenticatedApi("live/interactions", { op: "seat", roomId, action, ...extra });
}
