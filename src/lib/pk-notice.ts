import type { LiveSnapshot } from "@/lib/phase3-schemas";

type Battle = NonNullable<LiveSnapshot["battle"]>;
type Side = Battle["participants"][number];
type Supporter = Side["top_supporters"][number];

/** The wide red "send the first gift" strip shows this long before it shrinks to a pill. */
export const BOOST_INTRO_MS = 6000;
/** The end-of-match strip (winner and MVP) shows this long, then the supporter circles return. */
export const RESULT_STRIP_MS = 6000;

/** The mid-match boost is announced this long before it opens. */
export const BOOST_SOON_MS = 10000;

export type PkNotice =
  | { kind: "boost-intro"; seconds: number }
  | { kind: "boost"; seconds: number }
  | { kind: "mid-soon"; seconds: number }
  | { kind: "mid-intro"; multiplier: number | null; seconds: number }
  | { kind: "mid"; multiplier: number | null; seconds: number }
  | { kind: "result"; winner: Side | null; names: string; mvp: Supporter | null };

/**
 * The PK notice under the two videos, TikTok style, for the server time `at` (ms):
 * at the start, while a host has not had a gift and the ×3 window is open, a strip that becomes
 * a countdown pill; at the end, for a few seconds, the winner and their MVP.
 */
export function pkNotice(battle: Battle, at: number): PkNotice | null {
  if (battle.phase === "active" && battle.boost_ends_at && battle.starts_at) {
    const left = Date.parse(battle.boost_ends_at) - at;
    const waiting = battle.participants.some((p) => !p.first_gift);
    if (left > 0 && waiting) {
      const seconds = Math.ceil(left / 1000);
      return at - Date.parse(battle.starts_at) < BOOST_INTRO_MS
        ? { kind: "boost-intro", seconds }
        : { kind: "boost", seconds };
    }
  }
  if (battle.phase === "active" && battle.boost) {
    const start = Date.parse(battle.boost.startsAt);
    const end = Date.parse(battle.boost.endsAt);
    const multiplier = battle.boost.multiplier;
    if (at >= start - BOOST_SOON_MS && at < start)
      return { kind: "mid-soon", seconds: Math.ceil((start - at) / 1000) };
    if (at >= start && at < end) {
      const seconds = Math.ceil((end - at) / 1000);
      return at - start < BOOST_INTRO_MS
        ? { kind: "mid-intro", multiplier, seconds }
        : { kind: "mid", multiplier, seconds };
    }
  }
  if (battle.phase === "victory_lap" && battle.victory_ends_at) {
    const lapStart = Date.parse(battle.victory_ends_at) - battle.victory_seconds * 1000;
    if (at - lapStart < RESULT_STRIP_MS) {
      const winner =
        battle.result !== "draw" && battle.winner_id
          ? (battle.participants.find((p) => p.user_id === battle.winner_id) ?? null)
          : null;
      return {
        kind: "result",
        winner,
        names: winnerNames(battle),
        mvp: winner ? mvpOf(battle, winner) : null,
      };
    }
  }
  return null;
}

/** Who won, for a line of text: the winner, both hosts of the winning 2 vs 2 team, or "" on a draw. */
export function winnerNames(battle: Battle) {
  if (battle.result === "draw" || !battle.winner_id) return "";
  if (battle.format === "teams" && battle.winning_team)
    return battle.participants
      .filter((p) => p.team === battle.winning_team)
      .map((p) => p.name)
      .join(" & ");
  return battle.participants.find((p) => p.user_id === battle.winner_id)?.name ?? "";
}

/** The match MVP: the biggest supporter of the winning host (of either winner in 2 vs 2). */
export function mvpOf(battle: Battle, winner: Side): Supporter | null {
  const sides =
    battle.format === "teams" && battle.winning_team
      ? battle.participants.filter((p) => p.team === battle.winning_team)
      : [winner];
  let best: Supporter | null = null;
  for (const side of sides) {
    const top = side.top_supporters[0];
    if (top && (!best || top.points > best.points)) best = top;
  }
  return best;
}

/** 1 → "1st", 2 → "2nd", 3 → "3rd", 4 → "4th". */
export function placeLabel(rank: number) {
  return rank === 1 ? "1st" : rank === 2 ? "2nd" : rank === 3 ? "3rd" : `${rank}th`;
}

/**
 * Places by points right now (ties share a place), or the final ones once the match is over.
 * For 2 vs 2 a host's place is their team's (1 for the leading team, 2 for the other).
 */
export function battlePlaces(battle: Battle) {
  const out = new Map<string, number>();
  const final = battle.phase === "victory_lap" || battle.phase === "connected";
  if (final && battle.participants.every((p) => p.rank != null)) {
    for (const p of battle.participants) out.set(p.user_id, p.rank ?? 1);
    return out;
  }
  if (battle.format === "teams") {
    const total = (team: number) =>
      battle.participants.filter((p) => p.team === team).reduce((n, p) => n + p.score, 0);
    const a = total(1);
    const b = total(2);
    for (const p of battle.participants)
      out.set(p.user_id, a === b ? 1 : (p.team === 1) === a > b ? 1 : 2);
    return out;
  }
  for (const p of battle.participants)
    out.set(p.user_id, 1 + battle.participants.filter((o) => o.score > p.score).length);
  return out;
}

/** A match request in a PK connection stays open this long (pk_host_action uses 60s too). */
export const MATCH_REQUEST_MS = 60_000;

export type MatchDraft = { format: "solo" | "teams"; team1: string[] };

/**
 * The open match request of a connected PK at server time `at` (ms): who asked, who has agreed,
 * the format and, for 2 vs 2, the requester's team (requester and partner). Null when none.
 */
export function matchRequest(battle: Battle, at: number) {
  const by = battle.match_requested_by;
  if (battle.phase !== "connected" || !by || !battle.match_requested_at) return null;
  const left = Date.parse(battle.match_requested_at) + MATCH_REQUEST_MS - at;
  if (!(left > 0)) return null;
  const teams = battle.match_format === "teams" && battle.participants.length === 4;
  return {
    by: battle.participants.find((p) => p.user_id === by) ?? null,
    ready: new Set([...battle.match_ready, by]),
    format: (teams ? "teams" : "solo") as MatchDraft["format"],
    team1: teams ? [by, battle.match_partner].filter((x): x is string => Boolean(x)) : [],
    seconds: Math.ceil(left / 1000),
  };
}

/** How many points a gift's coins count for at `at`: the mid-match boost's multiplier while it
 * runs, otherwise 1 (the server decides; this is only for showing the viewer's own taps at once). */
export function boostMultiplier(battle: Battle | null, at: number) {
  const b = battle?.phase === "active" ? battle.boost : null;
  if (!b?.multiplier) return 1;
  return at >= Date.parse(b.startsAt) && at < Date.parse(b.endsAt) ? b.multiplier : 1;
}

/** The end-of-match notice (server text): "1,200 coins to your wallet · +2,400 boost points ·
 * +50 like points (match score only)" → real coins, and the points that only counted in the game. */
export function pkPoints(body: string) {
  const m = /^([\d,]+) coins\D+\+([\d,]+) boost\D+\+([\d,]+) like/.exec(body);
  const n = (v: string) => Number(v.replace(/,/g, ""));
  return m ? { coins: n(m[1]!), boost: n(m[2]!), likes: n(m[3]!) } : null;
}
