import { useEffect, useState } from "react";

/**
 * True once the page has been hidden (app in the background, phone locked, another tab) for
 * longer than `graceMs`; false again the moment it is visible. A LIVE room leaves (and drops
 * its media connection) while away, so closing the app takes you out of the LIVE, and opening
 * it again brings you back.
 */
export function useAway(graceMs: number) {
  const [away, setAway] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const update = () => {
      clearTimeout(timer);
      if (document.visibilityState === "hidden") timer = setTimeout(() => setAway(true), graceMs);
      else setAway(false);
    };
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [graceMs]);
  return away;
}
