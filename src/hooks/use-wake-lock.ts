import { useEffect } from "react";

type WakeLockSentinelLike = { release: () => Promise<void>; released?: boolean };
type WakeLockApi = { request: (type: "screen") => Promise<WakeLockSentinelLike> };

/**
 * Keeps the phone's screen on while `on` (watching or hosting a LIVE), where the browser offers the
 * Screen Wake Lock API (Android Chrome, iPhone Safari 16.4+ and home-screen apps). The lock drops by
 * itself when the page is hidden, so it is taken again each time the page comes back.
 */
export function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || typeof navigator === "undefined") return;
    const api = (navigator as unknown as { wakeLock?: WakeLockApi }).wakeLock;
    if (!api) return;
    let lock: WakeLockSentinelLike | null = null;
    let done = false;
    const take = () => {
      if (done || document.visibilityState !== "visible" || (lock && !lock.released)) return;
      api
        .request("screen")
        .then((l) => {
          if (done) void l.release().catch(() => {});
          else lock = l;
        })
        .catch(() => {});
    };
    take();
    document.addEventListener("visibilitychange", take);
    return () => {
      done = true;
      document.removeEventListener("visibilitychange", take);
      if (lock) void lock.release().catch(() => {});
    };
  }, [on]);
}
