import { useSyncExternalStore } from "react";

/** App-wide sound preference shared by every feed player (browsers require muted autoplay first). */
let muted = true;
const listeners = new Set<() => void>();
export function setMuted(value: boolean) {
  muted = value;
  for (const l of listeners) l();
}
export function useMuted() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => muted,
    () => true,
  );
}
