import { iso1A2Code } from "@rapideditor/country-coder";
import { nearestKurdishCity, type KurdishCity } from "./live-place";

/**
 * Turns the host's GPS position into the LIVE's place on our own server, with an offline
 * border map (no outside service sees the position). Only the result is kept.
 */
export function placeFromPosition(
  lat: number,
  lon: number,
): { country: string; city: KurdishCity | null } | null {
  const raw = iso1A2Code([lon, lat]);
  const country = typeof raw === "string" && /^[A-Z]{2}$/.test(raw) ? raw : null;
  if (!country) return null;
  return { country, city: country === "IQ" ? nearestKurdishCity(lat, lon) : null };
}
