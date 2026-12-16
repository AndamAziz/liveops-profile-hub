/**
 * Which page of an account last asked for a media token for a room. The media server keeps one
 * connection per account in a room, so a page that is thrown out as a "duplicate" asks the
 * server whether another page really took its place: if the newest token was still its own, the
 * duplicate was its own connection being rebuilt (a network change, a stuck reconnect) and it
 * reconnects by itself instead of waiting for a "Watch here" tap.
 */
export type MediaOwner = "this" | "other" | "unknown";

const TAB_KEY = /^[A-Za-z0-9_-]{6,40}$/;

/** One id per page load: every tab (and every reload) is its own page. */
let tabId: string | null = null;
export function mediaTabId(): string {
  if (!tabId) {
    const raw =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
    tabId = raw.replace(/[^A-Za-z0-9]/g, "").slice(0, 20);
  }
  return tabId;
}

export function validTab(tab: unknown): tab is string {
  return typeof tab === "string" && TAB_KEY.test(tab);
}

type Entry = { tab: string | null; at: number };
const MAX_AGE = 12 * 60 * 60 * 1000;
const MAX_ENTRIES = 20000;

/** Server memory: user+room → the page that got the newest token (null: a page without an id). */
export function createOwnerBook(now: () => number = Date.now) {
  const book = new Map<string, Entry>();
  const key = (user: string, room: string) => `${user}:${room}`;
  return {
    note(user: string, room: string, tab: string | null) {
      const k = key(user, room);
      book.delete(k);
      book.set(k, { tab, at: now() });
      if (book.size > MAX_ENTRIES) {
        const oldest = book.keys().next().value;
        if (oldest !== undefined) book.delete(oldest);
      }
    },
    owner(user: string, room: string, tab: string): MediaOwner {
      const e = book.get(key(user, room));
      if (!e || now() - e.at > MAX_AGE) return "unknown";
      return e.tab === tab ? "this" : "other";
    },
  };
}

export const mediaOwners = createOwnerBook();
