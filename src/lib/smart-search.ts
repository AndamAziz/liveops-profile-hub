import { z } from "zod";

/** One person in a smart search answer (service-only search_suggest). */
export const searchPersonSchema = z.object({
  id: z.string(),
  display_name: z.string(),
  username: z.string().nullable(),
  avatar_url: z.string().nullable(),
  level: z.number().nullable(),
  verified: z.boolean().default(false),
  following: z.boolean(),
  follows_you: z.boolean(),
  followers_count: z.number(),
  live_room_id: z.string().nullable(),
});
export const searchTagSchema = z.object({
  tag: z.string(),
  videos: z.number(),
  views: z.number().nullable().transform((v) => v ?? 0),
});
export const searchSuggestSchema = z.object({
  people: z.array(searchPersonSchema),
  tags: z.array(searchTagSchema),
});
export type SearchPerson = z.infer<typeof searchPersonSchema>;
export type SearchSuggest = z.infer<typeof searchSuggestSchema>;

const RECENT_KEY = "kt-recent-search";
const RECENT_MAX = 10;

/** Searches this device made, newest first. */
export function recentSearches(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]") as unknown;
    return Array.isArray(v) ? v.filter((s): s is string => typeof s === "string").slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}
function saveRecent(list: string[]) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, RECENT_MAX)));
  } catch {
    /* private mode */
  }
}
export function rememberSearch(text: string) {
  const v = text.trim();
  if (!v) return;
  const key = v.toLowerCase();
  saveRecent([v, ...recentSearches().filter((s) => s.toLowerCase() !== key)]);
}
export function forgetSearch(text: string) {
  saveRecent(recentSearches().filter((s) => s !== text));
}
export function clearSearches() {
  saveRecent([]);
}

/** Splits `text` around the first plain (case-insensitive) match of `q`, for highlighting. */
export function highlightParts(text: string, q: string): [string, string, string] {
  const needle = q.trim().replace(/^[@#]/, "").toLowerCase();
  const i = needle ? text.toLowerCase().indexOf(needle) : -1;
  if (i < 0) return [text, "", ""];
  return [text.slice(0, i), text.slice(i, i + needle.length), text.slice(i + needle.length)];
}
