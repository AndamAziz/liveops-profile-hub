import type { LiveSnapshot } from "./phase3-schemas";

type BattleSnapshot = NonNullable<LiveSnapshot["battle"]>;
/** A gift the viewer just sent to a PK host: that side shows at least `target` points. */
export type OwnPoints = { battle: string; user: string; target: number; until: number };
/** How long a tapped gift's points are shown before the server's count must include them. */
export const OWN_POINTS_MS = 6000;
/**
 * PK scores with the viewer's own gifts added at once (TikTok style), never lower than the
 * server's: once the server count includes the gift, its number is shown as it is.
 */
export function withOwnGifts(
  battle: BattleSnapshot | null,
  own: OwnPoints[],
  now: number,
): BattleSnapshot | null {
  if (!battle || battle.phase !== "active" || !own.length) return battle;
  let changed = false;
  const participants = battle.participants.map((pt) => {
    let best = pt.score;
    for (const o of own)
      if (o.battle === battle.id && o.user === pt.user_id && o.until > now && o.target > best)
        best = o.target;
    if (best === pt.score) return pt;
    changed = true;
    return { ...pt, score: best };
  });
  return changed ? { ...battle, participants } : battle;
}
