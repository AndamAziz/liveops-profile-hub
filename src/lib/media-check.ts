/**
 * Picture check rules (shared by the server check and its tests). Every picture and video people
 * post (videos and photo posts with their cover picture, stories, profile photos, covers, LIVE
 * background pictures) is looked at on our own server before it is shown to anyone
 * (src/lib/media-check.server.ts, deploy/moderation/nsfw-worker.mjs). The model gives each
 * picture the chance that it is not suitable for families (nudity, sexual content, underwear or
 * swimwear that shows too much); these rules turn those chances into a yes or no.
 */

/** The model reads square pictures of this size. */
export const CHECK_SIZE = 384;

/** A single picture is refused from this score. */
export const IMAGE_LIMIT = 0.9;
/** A video is refused when one frame is this sure… */
export const VIDEO_SURE = 0.97;
/** …or when at least two frames reach this score (one unlucky frame is not enough). */
export const VIDEO_LIMIT = 0.85;

export const MAX_FRAMES = 16;
const MIN_FRAMES = 4;
const STEP_SECONDS = 1.5;

/** How many frames of a video are looked at: one every 1.5 seconds, 4 to 16. */
export function frameCount(durationSeconds: number) {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return MAX_FRAMES;
  return Math.min(MAX_FRAMES, Math.max(MIN_FRAMES, Math.ceil(durationSeconds / STEP_SECONDS)));
}

export type CheckKind = "image" | "video";

/** Whether the scores of one picture or video mean it must not be posted. */
export function refused(kind: CheckKind, scores: readonly number[]) {
  if (!scores.length) return false;
  const top = Math.max(...scores);
  if (kind === "image") return top >= IMAGE_LIMIT;
  return top >= VIDEO_SURE || scores.filter((s) => s >= VIDEO_LIMIT).length >= 2;
}

/** The message people see (translated by the client). */
export const REFUSED_MESSAGE =
  "This picture or video can't be posted: it isn't suitable for everyone.";

/** Where a checked file was going to be used (kept in the check log). */
export type CheckPlace = "video" | "photos" | "thumb" | "story" | "avatar" | "cover" | "live_bg";
