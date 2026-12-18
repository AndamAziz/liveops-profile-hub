/**
 * City LIVEs: the cities a person may choose in Settings (only the name, never a location,
 * and only if they want). Keep in step with the check in deploy/live/city-lives.sql.
 */
export const CITIES = ["erbil", "sulaymaniyah", "duhok", "kirkuk", "europe"] as const;
export type City = (typeof CITIES)[number];

/** English names, translated through t(). */
export const CITY_NAMES: Record<City, string> = {
  erbil: "Erbil",
  sulaymaniyah: "Sulaymaniyah",
  duhok: "Duhok",
  kirkuk: "Kirkuk",
  europe: "Europe",
};

export function isCity(value: unknown): value is City {
  return typeof value === "string" && (CITIES as readonly string[]).includes(value);
}

/**
 * The city sections of the LIVE page: only cities with a LIVE on now, in the fixed order
 * above, each with how many LIVEs it has.
 */
export function citySections(
  rooms: { id: string }[],
  cityOf: Map<string, City>,
): { city: City; count: number }[] {
  const counts = new Map<City, number>();
  for (const r of rooms) {
    const c = cityOf.get(r.id);
    if (c) counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  return CITIES.filter((c) => counts.has(c)).map((city) => ({ city, count: counts.get(city)! }));
}
