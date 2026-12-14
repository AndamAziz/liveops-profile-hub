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
 * Screen protection is off: the owner wants everyone free to take screenshots and record the
 * screen everywhere (LIVE rooms, PK, feed, stories). Setting this back to true restores the
 * old rule below (profiles and admin tools only) and the story block.
 */
export const SCREEN_PROTECTION = false;

/** Pages people may screenshot: every page while protection is off, else profiles and admin tools. */
export function screenshotAllowed(pathname: string) {
  return !SCREEN_PROTECTION || /^\/(profile|admin)(\/|$)/.test(pathname);
}
