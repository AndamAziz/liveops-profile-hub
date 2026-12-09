import { useEffect } from "react";

/**
 * Blocks screenshots and screen recording while `on`, where the platform allows it:
 * the Kurd Tik Android app (1.0.6+) sets FLAG_SECURE through `KurdTikNative.secure`.
 * Browsers offer no way to stop a screenshot, so there this only does nothing.
 */
type SecureBridge = { secure?: (on: boolean) => void };

function setSecure(on: boolean) {
  if (typeof window === "undefined") return;
  const bridge = (window as unknown as { KurdTikNative?: SecureBridge }).KurdTikNative;
  try {
    if (bridge && typeof bridge.secure === "function") bridge.secure(on);
  } catch {
    /* older app without the method */
  }
}

export function useSecureScreen(on = true) {
  useEffect(() => {
    if (!on) return;
    setSecure(true);
    return () => setSecure(false);
  }, [on]);
}
