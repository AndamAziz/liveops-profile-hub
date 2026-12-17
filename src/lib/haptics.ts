/**
 * A light touch on the phone for a like, sending a gift and winning a PK (no setting, no
 * button): the Android app (1.0.15+) uses the system's own haptic feedback through
 * KurdTikNative.haptic, which follows the phone's touch-feedback setting; Android browsers get a
 * very short navigator.vibrate on touch screens. iPhone browsers cannot vibrate from the web,
 * so nothing happens there, and computers are never touched.
 */
export type HapticKind = "tap" | "send" | "success";

/** Milliseconds for navigator.vibrate: a tick, a firmer tick, and a short double buzz. */
export const HAPTIC_PATTERN: Record<HapticKind, number | number[]> = {
  tap: 8,
  send: 16,
  success: [14, 70, 26],
};

/** Quick like taps feel like one steady tick, never a buzz (at most one per 70ms). */
const TAP_GAP = 70;
let lastTap = 0;

type NativeHaptic = { haptic?: (kind: string) => void };

export function haptic(kind: HapticKind, now = Date.now()) {
  if (typeof window === "undefined") return;
  if (kind === "tap") {
    if (now - lastTap < TAP_GAP) return;
    lastTap = now;
  }
  try {
    const native = (window as unknown as { KurdTikNative?: NativeHaptic }).KurdTikNative;
    if (typeof native?.haptic === "function") {
      native.haptic(kind);
      return;
    }
    if (document.visibilityState !== "visible") return;
    if (!window.matchMedia?.("(pointer: coarse)").matches) return;
    navigator.vibrate?.(HAPTIC_PATTERN[kind]);
  } catch {
    // A vibration never breaks a tap.
  }
}
