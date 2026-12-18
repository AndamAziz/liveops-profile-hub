/**
 * Where a LIVE is, from the host's GPS when they go LIVE (owner, 18 Dec 2026: the whole world,
 * found by GPS, never chosen by hand). The server keeps only the country (ISO code) and, inside
 * the Kurdistan region, the nearest Kurdish city; coordinates are never stored.
 * Keep KURDISH_CITIES in step with the check in deploy/live/live-places.sql.
 */
export const KURDISH_CITIES = {
  erbil: { name: "Erbil", lat: 36.191, lon: 44.009 },
  sulaymaniyah: { name: "Sulaymaniyah", lat: 35.557, lon: 45.435 },
  duhok: { name: "Duhok", lat: 36.867, lon: 42.988 },
  kirkuk: { name: "Kirkuk", lat: 35.468, lon: 44.392 },
  halabja: { name: "Halabja", lat: 35.178, lon: 45.986 },
  zakho: { name: "Zakho", lat: 37.144, lon: 42.682 },
  soran: { name: "Soran", lat: 36.653, lon: 44.544 },
  ranya: { name: "Ranya", lat: 36.255, lon: 44.883 },
  kalar: { name: "Kalar", lat: 34.63, lon: 45.322 },
  koya: { name: "Koya", lat: 36.083, lon: 44.628 },
  akre: { name: "Akre", lat: 36.741, lon: 43.893 },
  chamchamal: { name: "Chamchamal", lat: 35.534, lon: 44.83 },
  khanaqin: { name: "Khanaqin", lat: 34.348, lon: 45.391 },
  shingal: { name: "Shingal", lat: 36.322, lon: 41.864 },
} as const;
export type KurdishCity = keyof typeof KURDISH_CITIES;
export const KURDISH_CITY_KEYS = Object.keys(KURDISH_CITIES) as [KurdishCity, ...KurdishCity[]];

/** A place is near a Kurdish city when it lies within this distance of its centre. */
export const CITY_RADIUS_KM = 30;

export function isKurdishCity(value: unknown): value is KurdishCity {
  return typeof value === "string" && Object.hasOwn(KURDISH_CITIES, value);
}

function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const rad = Math.PI / 180;
  const dLat = (bLat - aLat) * rad;
  const dLon = (bLon - aLon) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** The nearest Kurdish city within CITY_RADIUS_KM, or null. */
export function nearestKurdishCity(lat: number, lon: number): KurdishCity | null {
  let best: KurdishCity | null = null;
  let bestKm = CITY_RADIUS_KM;
  for (const key of KURDISH_CITY_KEYS) {
    const c = KURDISH_CITIES[key];
    const km = distanceKm(lat, lon, c.lat, c.lon);
    if (km <= bestKm) {
      best = key;
      bestKm = km;
    }
  }
  return best;
}

/** One section key per LIVE: the Kurdish city when there is one, else the country code. */
export function placeKey(place: {
  country?: string | null | undefined;
  place?: string | null | undefined;
}): string | null {
  if (isKurdishCity(place.place)) return place.place;
  return place.country && /^[A-Z]{2}$/.test(place.country) ? place.country : null;
}

/**
 * The place sections of the LIVE page: only places with a LIVE on now, the busiest first
 * (Kurdish cities before countries on a tie), each with how many LIVEs it has.
 */
export function placeSections(
  rooms: { id: string }[],
  keyOf: Map<string, string>,
): { key: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const r of rooms) {
    const k = keyOf.get(r.id);
    if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return [...counts]
    .map(([key, count]) => ({ key, count }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        Number(isKurdishCity(b.key)) - Number(isKurdishCity(a.key)) ||
        a.key.localeCompare(b.key),
    );
}

/** The country's name in the app language (the browser's own list), else the code. */
export function countryName(code: string, locale: string): string {
  try {
    return new Intl.DisplayNames([locale, "en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}
