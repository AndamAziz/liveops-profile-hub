/**
 * How long a feed video is really watched. Feed videos loop, so `ended` never fires: before this
 * only the first second or two of each view was saved and no view was ever marked completed
 * (owner review, Dec 2026). The slide feeds every `timeupdate` through watchStep.
 */
export type WatchState = {
  /** Milliseconds actually played in this visit (loops add up). */
  ms: number;
  /** currentTime at the previous step, or null after a pause in tracking. */
  last: number | null;
  /** Played to the end at least once, after watching most of it. */
  completed: boolean;
};

export const newWatch = (): WatchState => ({ ms: 0, last: null, completed: false });

/** Most of the video must have been played for reaching the end to count (a seek to the end does not). */
const MOST = 0.7;

export function watchStep(s: WatchState, t: number, d: number): WatchState {
  if (!Number.isFinite(t) || t < 0) return s;
  const known = Number.isFinite(d) && d > 0;
  let { ms, completed } = s;
  const last = s.last;
  if (last !== null) {
    const step = t - last;
    if (step > 0 && step < 1.5) {
      ms += step * 1000;
    } else if (step < 0 && known && last >= d - 1.2 && t < 1.2) {
      // The video looped: the rest of the last round and the start of the new one were played.
      ms += (Math.max(0, d - last) + t) * 1000;
      if (ms >= MOST * d * 1000) completed = true;
    }
    // Any other jump is a seek and adds nothing.
  }
  if (known && t >= d - 0.3 && ms >= MOST * d * 1000) completed = true;
  return { ms, last: t, completed };
}

/** Forget the last position (the video was paused or left), keeping what was watched. */
export const watchPause = (s: WatchState): WatchState => ({ ...s, last: null });
