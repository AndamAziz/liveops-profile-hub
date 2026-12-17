import { z } from "zod";
import type { FeedArgs } from "./video-queries";

/**
 * The grid a video was opened from (a profile, its Liked / Saved tabs, a hashtag, a search,
 * Discover's trending videos or a sound), so the video page swipes through the rest of that list
 * from the tapped video, TikTok style, instead of showing it alone.
 */
export const videoListModes = [
  "user",
  "liked",
  "saved",
  "hashtag",
  "search",
  "trending",
  "sound",
] as const;
export type VideoListMode = (typeof videoListModes)[number];

export type VideoList = {
  list: VideoListMode;
  target?: string | undefined;
  tag?: string | undefined;
  q?: string | undefined;
};

/** The /video/$videoId search: every part optional, anything odd is dropped. */
export const videoListSearch = z.object({
  list: z.enum(videoListModes).optional().catch(undefined),
  target: z.uuid().optional().catch(undefined),
  tag: z.string().max(60).optional().catch(undefined),
  q: z.string().max(80).optional().catch(undefined),
});
export type VideoListSearch = z.infer<typeof videoListSearch>;

/**
 * The feed request for a list, with exactly the arguments its grid used, so the video page reads
 * the grid's own cached pages. Null when the list is missing or incomplete.
 */
export function listArgs(
  search:
    | {
        list?: VideoListMode | undefined;
        target?: string | undefined;
        tag?: string | undefined;
        q?: string | undefined;
      }
    | undefined,
): FeedArgs | null {
  switch (search?.list) {
    case "user":
    case "sound":
      return search.target ? { mode: search.list, target: search.target } : null;
    case "liked":
    case "saved":
    case "trending":
      return { mode: search.list };
    case "hashtag":
      return search.tag ? { mode: "hashtag", tag: search.tag } : null;
    case "search":
      return search.q ? { mode: "search", q: search.q } : null;
    default:
      return null;
  }
}

/** The link search for a grid item: only the parts its list needs. */
export function listLinkSearch(list: VideoList | undefined): VideoListSearch {
  if (!list || !listArgs(list)) return {};
  return {
    list: list.list,
    ...(list.target ? { target: list.target } : {}),
    ...(list.tag ? { tag: list.tag } : {}),
    ...(list.q ? { q: list.q } : {}),
  };
}

/** Index of the opened video in a list, or -1. */
export function startIndex(ids: readonly string[], start: string | undefined) {
  return start ? ids.indexOf(start) : -1;
}
