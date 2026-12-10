import { useEffect } from "react";

/**
 * Blocks screenshots and screen recording while `on`, where the platform allows it:
 * the Kurd Tik Android app (1.0.6+) sets FLAG_SECURE through `KurdTikNative.secure`.
 * Browsers offer no way to stop a screenshot, so there this only does nothing.
 *
 * Several holders can ask at once (the page itself and an open story viewer), so the
 * block is counted: it lifts only when the last holder lets go.
 */
type SecureBridge = { secure?: (on: boolean) => void };

let holders = 0;

function setSecure(on: boolean) {
  if (typeof window === "undefined") return;
  const bridge = (window as unknown as { KurdTikNative?: SecureBridge }).KurdTikNative;
  try {
    if (bridge && typeof bridge.secure === "function") bridge.secure(on);
  } catch {
    /* older app without the method */
  }
}

function hold() {
  holders += 1;
  if (holders === 1) setSecure(true);
  return () => {
    holders = Math.max(0, holders - 1);
    if (holders === 0) setSecure(false);
  };
}

export function useSecureScreen(on = true) {
  useEffect(() => {
    if (!on) return;
    return hold();
  }, [on]);
}

/**
 * Pages people may screenshot: profiles only (and the owner's admin tools).
 * LIVE rooms, PK battles, the feed's videos and LIVE slides, stories and everything else stay protected.
 */
export function screenshotAllowed(pathname: string) {
  return /^\/(profile|admin)(\/|$)/.test(pathname);
}
