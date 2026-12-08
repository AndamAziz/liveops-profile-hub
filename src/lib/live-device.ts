/**
 * Which LIVEs this device (phone app or browser) is broadcasting. The media server keeps one
 * connection per account in a room, so a second device of the same host must not join its own
 * LIVE silently: that would take the broadcast from the first one. Such a device is asked
 * first whether to end the LIVE there and go LIVE here.
 */
const KEY = "kt-live-here";

function read(): string[] {
  const raw = localStorage.getItem(KEY);
  const list: unknown = raw ? JSON.parse(raw) : [];
  return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : [];
}

/** Records that this device started the LIVE (kept for the last few rooms only). */
export function markLiveHere(roomId: string) {
  try {
    const list = read().filter((id) => id !== roomId);
    localStorage.setItem(KEY, JSON.stringify([roomId, ...list].slice(0, 8)));
  } catch {
    /* storage unavailable: isLiveHere then never blocks */
  }
}

/** True when this device started the LIVE (or cannot tell, so it never locks the host out). */
export function isLiveHere(roomId: string) {
  if (typeof window === "undefined") return true;
  try {
    if (read().includes(roomId)) return true;
    // LIVEs started before this check existed left their mode in this tab's session.
    return sessionStorage.getItem(`kt-live-mode:${roomId}`) !== null;
  } catch {
    return true;
  }
}

const countdownKey = (roomId: string) => `kt-countdown:${roomId}`;

/** Go LIVE asks the room page to open with a 3-2-1 countdown (this tab, once). */
export function markCountdown(roomId: string) {
  try {
    sessionStorage.setItem(countdownKey(roomId), "1");
  } catch {
    /* no countdown without storage */
  }
}

/** True once, on the first room visit after Go LIVE; the flag is removed as it is read. */
export function takeCountdown(roomId: string) {
  if (typeof window === "undefined") return false;
  try {
    const due = sessionStorage.getItem(countdownKey(roomId)) !== null;
    sessionStorage.removeItem(countdownKey(roomId));
    return due;
  } catch {
    return false;
  }
}
