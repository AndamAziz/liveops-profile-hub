/** How a host goes LIVE: camera on, voice only, or gaming with a shared screen. */
export type LiveMode = "camera" | "voice" | "screen";
const key = (roomId: string) => `kt-live-mode:${roomId}`;
export function saveLiveMode(roomId: string, mode: LiveMode) {
  try {
    sessionStorage.setItem(key(roomId), mode);
  } catch {
    /* private mode: fall back to the camera default */
  }
}
export function readLiveMode(roomId: string): LiveMode {
  if (typeof window === "undefined") return "camera";
  try {
    const v = sessionStorage.getItem(key(roomId));
    return v === "voice" || v === "screen" ? v : "camera";
  } catch {
    return "camera";
  }
}
export function canShareScreen() {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices?.getDisplayMedia === "function"
  );
}
