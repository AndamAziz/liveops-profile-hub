import { z } from "zod";

/** One LIVE's activity rank for the home feed (service-only live_rank). */
export const liveRankSchema = z.array(
  z.object({
    id: z.string(),
    host_id: z.string(),
    following: z.boolean(),
    friend: z.boolean(),
    viewers: z.number(),
    likes: z.number(),
    coins: z.number(),
    score: z.number(),
    /** Where the LIVE is (additive): country code and, in Kurdistan, the city key. */
    country: z.string().nullable().optional(),
    place: z.string().nullable().optional(),
  }),
);
export type LiveRank = z.infer<typeof liveRankSchema>;

type Feed = "for_you" | "following" | "friends" | string;

/**
 * Orders the LIVE rooms for a feed: most active first (by the server's rank, rooms the rank
 * does not know keep their place after the ranked ones). Following and Friends keep only
 * the LIVEs of people you follow / your friends, which then open the feed before any video.
 */
export function orderLives<R extends { id: string }>(
  rooms: R[],
  rank: LiveRank | undefined,
  feed: Feed,
): R[] {
  const byId = new Map((rank ?? []).map((r, i) => [r.id, { ...r, i }]));
  const sorted = [...rooms].sort((a, b) => (byId.get(a.id)?.i ?? 1e6) - (byId.get(b.id)?.i ?? 1e6));
  if (feed === "following") return sorted.filter((r) => byId.get(r.id)?.following);
  if (feed === "friends") return sorted.filter((r) => byId.get(r.id)?.friend);
  return sorted;
}

/**
 * Builds the slide order: Following / Friends start with every LIVE (they are already only
 * people you know); For you puts the most active LIVE second, then one LIVE after every
 * third video.
 */
export function feedSlides<V, R>(
  videos: V[],
  lives: R[],
  mode: "lead" | "interleave",
): ({ kind: "video"; video: V; i: number } | { kind: "live"; room: R; i: number })[] {
  const out: ({ kind: "video"; video: V; i: number } | { kind: "live"; room: R; i: number })[] = [];
  if (mode === "lead") {
    lives.forEach((room, i) => out.push({ kind: "live", room, i }));
    videos.forEach((video, i) => out.push({ kind: "video", video, i }));
    return out;
  }
  let live = 0;
  videos.forEach((video, i) => {
    out.push({ kind: "video", video, i });
    if (i % 3 === 0 && lives[live]) out.push({ kind: "live", room: lives[live++]!, i });
  });
  if (!videos.length) lives.forEach((room, i) => out.push({ kind: "live", room, i }));
  return out;
}

/**
 * The LIVE to move to when the one being watched ends: the most active other listed LIVE,
 * never the ended room itself and never the viewer's own LIVE.
 */
export function nextLive<R extends { id: string; host_id: string }>(
  rooms: R[],
  rank: LiveRank | undefined,
  endedRoomId: string,
  selfId: string,
): R | null {
  return (
    orderLives(rooms, rank, "for_you").find((r) => r.id !== endedRoomId && r.host_id !== selfId) ??
    null
  );
}

/**
 * A viewer's swipe in a LIVE, TikTok style: up (dir 1) moves to the next LIVE in the For you
 * order, down (-1) to the one before, going round; null when no other LIVE is on (the room
 * then opens the video feed). The viewer's own LIVE is never offered.
 */
export function swipeLive<R extends { id: string; host_id: string }>(
  rooms: R[],
  rank: LiveRank | undefined,
  currentId: string,
  selfId: string,
  dir: 1 | -1,
): R | null {
  const list = orderLives(rooms, rank, "for_you").filter((r) => r.host_id !== selfId);
  const others = list.filter((r) => r.id !== currentId);
  if (!others.length) return null;
  const i = list.findIndex((r) => r.id === currentId);
  if (i < 0) return (dir === 1 ? others[0] : others[others.length - 1]) ?? null;
  return list[(i + dir + list.length) % list.length] ?? null;
}
