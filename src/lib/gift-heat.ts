/**
 * A gift banner "heats up" with the coins one person keeps sending in a row (gift price ×
 * combo count): from 50 coins it glows like metal in a fire, ember → orange → red →
 * magenta → violet flame. Gold stays for the gold banners (big video gifts, legend entrances).
 */
export const HEAT_STEPS = [50, 200, 500, 1000, 3000] as const;

export function giftHeat(coins: number): number {
  let heat = 0;
  for (const step of HEAT_STEPS) if (coins >= step) heat += 1;
  return heat;
}
