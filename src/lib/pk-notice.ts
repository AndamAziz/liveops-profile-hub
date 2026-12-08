import type { LiveSnapshot } from "@/lib/phase3-schemas";

type Battle = NonNullable<LiveSnapshot["battle"]>;
type Side = Battle["participants"][number];
type Supporter = Side["top_supporters"][number];

/** The wide red "send the first gift" strip shows this long before it shrinks to a pill. */
export const BOOST_INTRO_MS = 6000;
/** The end-of-match strip (winner and MVP) shows this long, then the supporter circles return. */
export const RESULT_STRIP_MS = 6000;

export type PkNotice =
  | { kind: "boost-intro"; seconds: number }
  | { kind: "boost"; seconds: number }
  | { kind: "result"; winner: Side | null; mvp: Supporter | null };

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
  if (battle.phase === "victory_lap" && battle.victory_ends_at) {
    const lapStart = Date.parse(battle.victory_ends_at) - battle.victory_seconds * 1000;
    if (at - lapStart < RESULT_STRIP_MS) {
      const winner =
        battle.result !== "draw" && battle.winner_id
          ? (battle.participants.find((p) => p.user_id === battle.winner_id) ?? null)
          : null;
      return { kind: "result", winner, mvp: winner?.top_supporters[0] ?? null };
    }
  }
  return null;
}
