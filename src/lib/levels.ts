/**
 * Gifter level curve, mirrored from PostgreSQL level_threshold / level_for_coins.
 * Going from level k to k + 1 costs rate(k) · k² coins; the rate doubles every ten levels.
 * Earned levels stop at 50; higher (golden) levels are owner-only grants. The curve became
 * three times harder later: profiles.level_floor keeps the level people had before that.
 */
export const MAX_LEVEL = 50;

export const LEVEL_BANDS = [
  { group: "bronze", from: 1, to: 10, rate: 300, perk: "Level badge in chat and profile" },
  {
    group: "silver",
    from: 11,
    to: 20,
    rate: 600,
    perk: "Your entrance is announced in LIVE rooms",
  },
  { group: "gold", from: 21, to: 30, rate: 1200, perk: "Entrance chime for everyone in the room" },
  { group: "diamond", from: 31, to: 40, rate: 2400, perk: "Grand royal entrance with fanfare" },
  { group: "royal", from: 41, to: 50, rate: 4800, perk: "Shining royal badge everywhere" },
] as const;

const rateFor = (level: number): number => LEVEL_BANDS.find((b) => level <= b.to)?.rate ?? 4800;

/** Coins it takes to go from `level` to `level + 1`. */
export const stepCost = (level: number) => rateFor(level) * level * level;

const THRESHOLDS: number[] = [0, 0];
for (let level = 2, total = 0; level <= MAX_LEVEL; level += 1) {
  total += stepCost(level - 1);
  THRESHOLDS.push(total);
}

/** Lifetime coins sent needed to reach `level` (1 → 0). */
export const coinsFor = (level: number): number =>
  THRESHOLDS[Math.min(MAX_LEVEL, Math.max(1, Math.floor(level)))] ?? 0;
