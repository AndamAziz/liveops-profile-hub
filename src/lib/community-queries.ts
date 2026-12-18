import { queryOptions } from "@tanstack/react-query";
import { searchSuggestSchema } from "./smart-search";
import { liveRankSchema } from "./live-rank";
import { community } from "./community.functions";
import { directorySchema } from "./community-schemas";
import { z } from "zod";
import { STAGE_LAYOUTS } from "./stage-layout";
import { profileLinksSchema } from "./profile-links";
import { noteServerDate } from "./clock-skew";
export const directoryQuery = (
  q = "",
  feed: "recommended" | "popular" | "following" | "pk" | "followers" | "followed" = "recommended",
  page = 0,
  target?: string,
) =>
  queryOptions({
    queryKey: ["community-directory", q, feed, page, target],
    queryFn: async () =>
      directorySchema.parse(
        await community({
          data: { op: "directory", q, feed, page, ...(target ? { target } : {}) },
        }),
      ),
    staleTime: 10000,
  });
export const profileQuery = (target: string) =>
  queryOptions({
    queryKey: ["community-profile", target],
    queryFn: async () =>
      directorySchema.parse(await community({ data: { op: "profile", target } })),
  });
export const profileLinksQuery = (target: string) =>
  queryOptions({
    queryKey: ["profile-links", target],
    queryFn: async () => {
      const r = await community({ data: { op: "links", target } });
      return profileLinksSchema.parse("links" in r ? r.links : {});
    },
    staleTime: 60_000,
  });
export const profileCoverQuery = (target: string) =>
  queryOptions({
    queryKey: ["profile-cover", target],
    queryFn: async () => {
      const r = await community({ data: { op: "cover", target } });
      return "cover" in r && typeof r.cover === "string" ? r.cover : null;
    },
    staleTime: 60_000,
  });
export const historyQuery = (page = 0) =>
  queryOptions({
    queryKey: ["community-history", page],
    queryFn: async () => {
      const r = await community({ data: { op: "history", page } });
      if (!("wallet" in r) || !r.wallet || !r.ledger || !r.purchases || !r.gifts)
        throw new Error("Wallet unavailable");
      return { wallet: r.wallet, ledger: r.ledger, purchases: r.purchases, gifts: r.gifts };
    },
  });
export const notificationsQuery = () =>
  queryOptions({
    queryKey: ["community-notifications"],
    queryFn: async () => {
      const r = await community({ data: { op: "notifications" } });
      if (!("notifications" in r)) throw new Error("Notifications unavailable");
      return r.notifications;
    },
    refetchInterval: 30000,
  });
export const roomQuery = (room: string) =>
  queryOptions({
    queryKey: ["community-room", room],
    queryFn: async () => {
      const r = await community({ data: { op: "room", room } });
      if (!("presentation" in r)) throw new Error("Room unavailable");
      return r;
    },
    refetchInterval: 30000,
  });
export const presentationSchema = z.object({
  media_state: z.string(),
  test_only: z.boolean(),
  comments_enabled: z.boolean(),
  opponent_muted: z.boolean().default(false),
  muted_by_opponent: z.boolean().default(false),
  /** PK hosts this room silenced one by one (their LIVE's sound stays out of this one). */
  muted_rooms: z.array(z.string()).default([]),
  /** PK hosts that silenced this room (so they are not heard here either). */
  muted_me: z.array(z.string()).default([]),
  category: z.string(),
  host_name: z.string(),
  host_username: z.string().nullable(),
  host_avatar: z.string().nullable(),
  can_moderate: z.boolean(),
  is_host: z.boolean(),
  keyword_filters: z.array(z.string()),
  likes: z.number(),
  liked: z.boolean(),
  /** The viewer's own likes in this LIVE (additive). */
  my_likes: z.number().catch(0).default(0),
  shares: z.number().default(0),
  stage_layout: z.enum(STAGE_LAYOUTS).catch("panel"),
  /** Host's picture shown behind them while the camera is off. */
  background_url: z.string().nullable().default(null),
  /** The mic guest the host made big: they take the host's place and the host theirs. */
  featured_user_id: z.string().nullable().default(null),
  pinned: z
    .object({
      id: z.string(),
      userId: z.string(),
      name: z.string(),
      avatar: z.string().nullable(),
      level: z.number().nullable(),
      body: z.string(),
      until: z.string(),
    })
    .nullable()
    .default(null),
  admins: z.array(z.string()).default([]),
  /** Team match between the people on the mic (current, or just finished). */
  team: z
    .object({
      id: z.string(),
      phase: z.enum(["active", "ended", "stopped"]),
      ends_at: z.string(),
      result: z.string().nullable(),
      winner_team: z.number().nullable(),
      members: z.array(
        z.object({
          user_id: z.string(),
          team: z.number(),
          score: z.number(),
          name: z.string(),
          avatar_url: z.string().nullable(),
        }),
      ),
    })
    .nullable()
    .default(null),
});
/** A 503: the server was busy (or a provider is not set up); the request can be tried again. */
export const BUSY_MESSAGE = "The server is busy. Please try again.";
export const OFFLINE_MESSAGE = "No internet connection";
/** A 429: the rolling comment limit; the same comment can be sent again a moment later. */
export const RATE_MESSAGE = "Please wait before sending another message";
export async function authenticatedApi(
  path: string,
  body?: unknown,
  init: { signal?: AbortSignal } = {},
) {
  const { supabase } = await import("@/integrations/supabase/client");
  const session = await supabase.auth.getSession();
  if (!session.data.session) throw new Error("Sign in required");
  if (typeof navigator !== "undefined" && navigator.onLine === false)
    throw new Error(OFFLINE_MESSAGE);
  let r: Response;
  try {
    r = await fetch(`/api/public/v1/${path}`, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: `Bearer ${session.data.session.access_token}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      ...(init.signal ? { signal: init.signal } : {}),
    });
  } catch (e) {
    // A dropped network is a passing failure: callers and React Query retry it.
    if (e instanceof Error && e.name === "AbortError") throw e;
    throw new Error(OFFLINE_MESSAGE, { cause: e });
  }
  // Our server's clock: corrects the stored sign-in expiry on phones whose clock is wrong.
  noteServerDate(r.headers.get("date"));
  // A proxy page (deploy restart, gateway timeout) is not JSON: treat it like a busy moment.
  const data: unknown = await r.json().catch(() => null);
  if (data === null && r.ok) throw new Error(BUSY_MESSAGE);
  const reason =
    data && typeof data === "object" && "reason" in data && typeof data.reason === "string"
      ? data.reason
      : "";
  if (!r.ok && reason && r.status !== 503) throw new Error(`reason:${reason}`);
  if (!r.ok)
    throw new Error(
      r.status === 429 ? RATE_MESSAGE : r.status >= 500 ? BUSY_MESSAGE : "Action not permitted",
    );
  return data;
}
export const liveReportQuery = (room: string) =>
  queryOptions({
    queryKey: ["live-report", room],
    queryFn: async () => {
      const r = await community({ data: { op: "live_report", room } });
      if (!("report" in r) || !r.report) throw new Error("Report unavailable");
      return r.report;
    },
  });
export const liveReportsQuery = () =>
  queryOptions({
    queryKey: ["live-reports"],
    queryFn: async () => {
      const r = await community({ data: { op: "live_reports" } });
      if (!("reports" in r) || !r.reports) throw new Error("Reports unavailable");
      return r.reports;
    },
  });

/** Ranked people and hashtags for a search box (smart search). */
export const searchSuggestQuery = (q: string, limit = 8) =>
  queryOptions({
    queryKey: ["search-suggest", q.trim().toLowerCase(), limit],
    queryFn: async () =>
      searchSuggestSchema.parse(await community({ data: { op: "search", q: q.trim(), limit } })),
    staleTime: 30000,
    enabled: q.trim().replace(/^[@#]+/, "").length > 0,
  });

/** LIVEs ranked by activity (viewers, likes, gifts, comments) for the home feed. */
export const liveRankQuery = () =>
  queryOptions({
    queryKey: ["live-rank"],
    queryFn: async () => {
      const r = (await community({ data: { op: "live_rank" } })) as { rooms: unknown };
      return liveRankSchema.parse(r.rooms);
    },
    staleTime: 15000,
    refetchInterval: 20000,
  });
