/**
 * Hosts whose LIVE this device watched lately, so the feed's LIVE preview can say
 * "Recently watched" like TikTok. Kept on the device only (last 30 hosts).
 */
const KEY = "kt-watched-hosts";

function read(): string[] {
  try {
    const raw = localStorage.getItem(KEY);
    const list: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function markWatched(hostId: string) {
  try {
    const list = read().filter((id) => id !== hostId);
    localStorage.setItem(KEY, JSON.stringify([hostId, ...list].slice(0, 30)));
  } catch {
    /* storage unavailable: nothing is remembered */
  }
}

export function wasWatched(hostId: string) {
  if (typeof window === "undefined") return false;
  return read().includes(hostId);
}
