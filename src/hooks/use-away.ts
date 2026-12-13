import { useEffect, useState } from "react";

/**
 * True once the page has been hidden (app in the background, phone locked, another tab) for
 * longer than `graceMs`; false again the moment it is visible. A LIVE room leaves (and drops
 * its media connection) while away, so closing the app takes you out of the LIVE, and opening
 * it again brings you back. With `hold` (sharing the screen, where the page is hidden on
 * purpose) it never turns away; the grace starts again once the hold ends.
 */
export function useAway(graceMs: number, hold = false) {
  const [away, setAway] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const update = () => {
      clearTimeout(timer);
      if (document.visibilityState === "hidden" && !hold)
        timer = setTimeout(() => setAway(true), graceMs);
      else setAway(false);
    };
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [graceMs, hold]);
  return away;
}
