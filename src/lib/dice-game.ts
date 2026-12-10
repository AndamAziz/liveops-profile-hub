/**
 * The stage dice game: the host and mic guests each roll two dice once per round (the server
 * throws them); when the round ends, the highest total wins. Times here are this device's clock.
 */
export type DiceRoll = {
  userId: string;
  name: string;
  avatar: string | null;
  d1: number;
  d2: number;
  total: number;
  /** When this device first showed the roll (its dice tumble for ROLL_MS from then). */
  at: number;
};
export type DiceRound = {
  id: string;
  endsAt: number;
  players: number;
  rolls: DiceRoll[];
};

/** How long the dice tumble before they land. */
export const DICE_ROLL_MS = 1500;
/** How long the result stays on the stage after the round ends. */
export const DICE_RESULT_MS = 5200;

const die = (v: unknown) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 6 ? n : null;
};
const text = (v: unknown) => (typeof v === "string" ? v : "");

function parseRoll(v: unknown, at: number): DiceRoll | null {
  if (!v || typeof v !== "object") return null;
  const r = v as Record<string, unknown>;
  const d1 = die(r["d1"]);
  const d2 = die(r["d2"]);
  const userId = text(r["userId"]);
  if (!d1 || !d2 || !userId) return null;
  return {
    userId,
    name: text(r["name"]),
    avatar: typeof r["avatar"] === "string" ? r["avatar"] : null,
    d1,
    d2,
    total: d1 + d2,
    at,
  };
}

/**
 * Adds a `dice_rolled` event to the round being shown. `skew` is the server clock minus this
 * device's. The roller's dice tumble now; anyone else in the list already landed. Returns the
 * current round unchanged for an event that is not usable or already over.
 */
export function mergeDiceRound(
  cur: DiceRound | null,
  payload: Record<string, unknown>,
  now: number,
  skew: number,
): DiceRound | null {
  const id = text(payload["roundId"]);
  const ends = Date.parse(text(payload["endsAt"]));
  const roller = parseRoll(payload, now);
  if (!id || !Number.isFinite(ends) || !roller) return cur;
  const endsAt = ends - skew;
  if (endsAt + DICE_RESULT_MS < now) return cur;
  const base = cur && cur.id === id ? cur : { id, endsAt, players: 1, rolls: [] };
  const rolls = [...base.rolls];
  const list = Array.isArray(payload["rolls"]) ? payload["rolls"] : [];
  for (const item of [...list, payload]) {
    const r = parseRoll(item, now - DICE_ROLL_MS);
    if (!r || rolls.some((x) => x.userId === r.userId)) continue;
    // The one who just rolled: their dice tumble now.
    if (r.userId === roller.userId) r.at = now;
    rolls.push(r);
  }
  return {
    id,
    endsAt: Math.min(base.endsAt, endsAt),
    players: Math.max(1, Number(payload["players"]) || base.players),
    rolls,
  };
}

/** The round's result: the highest total and who threw it (several on a draw). */
export function diceWinners(round: DiceRound) {
  if (round.rolls.length < 2) return null;
  const top = Math.max(...round.rolls.map((r) => r.total));
  return { top, winners: round.rolls.filter((r) => r.total === top) };
}

/**
 * The cube's turn that shows a value on top of the front face: 1 front, 2 right, 3 top,
 * 4 bottom, 5 left, 6 back.
 */
export function diceFace(v: number): { x: number; y: number } {
  return (
    {
      1: { x: 0, y: 0 },
      2: { x: 0, y: -90 },
      3: { x: -90, y: 0 },
      4: { x: 90, y: 0 },
      5: { x: 0, y: 90 },
      6: { x: 0, y: 180 },
    }[v] ?? { x: 0, y: 0 }
  );
}
