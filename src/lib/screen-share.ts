import { useSyncExternalStore } from "react";

/**
 * Whether this page is sharing its screen into a LIVE right now. Sharing means looking at
 * another window or tab, so the LIVE page is hidden on purpose: while it is on, the room never
 * counts as away (which would leave the LIVE and end a host's broadcast).
 */
let sharing = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Marks one screen share as running; the returned function ends it (once). */
export function holdScreenShare() {
  sharing += 1;
  emit();
  let done = false;
  return () => {
    if (done) return;
    done = true;
    sharing = Math.max(0, sharing - 1);
    emit();
  };
}

export function isSharingScreen() {
  return sharing > 0;
}

export function useSharingScreen() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    isSharingScreen,
    () => false,
  );
}
