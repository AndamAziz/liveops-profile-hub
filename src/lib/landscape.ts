/**
 * Landscape full screen for watching a gaming LIVE, TikTok style.
 *
 * Browsers that can (Android Chrome, desktop) go real full screen and lock the screen to
 * landscape. Everywhere else (the Android app's WebView, iPhone Safari, a locked rotation) the
 * page itself is turned: `html.kt-land` rotates the body a quarter turn while the window is
 * portrait (CSS in styles.css), so the game fills the long side of the phone; turning the
 * phone sideways with auto-rotate on simply shows it without the turn.
 */
type OrientationLock = { lock?: (o: string) => Promise<void>; unlock?: () => void };

let wentFullscreen = false;

function native() {
  return (
    typeof document !== "undefined" && document.documentElement.classList.contains("kt-native")
  );
}

export async function enterLandscape() {
  if (typeof document === "undefined") return;
  document.documentElement.classList.add("kt-land");
  if (native()) return;
  try {
    if (document.fullscreenEnabled && !document.fullscreenElement) {
      await document.documentElement.requestFullscreen({ navigationUI: "hide" });
      wentFullscreen = true;
    }
    const o = screen.orientation as unknown as OrientationLock | undefined;
    await o?.lock?.("landscape");
  } catch {
    /* the CSS turn covers it */
  }
}

export function exitLandscape() {
  if (typeof document === "undefined") return;
  document.documentElement.classList.remove("kt-land");
  try {
    (screen.orientation as unknown as OrientationLock | undefined)?.unlock?.();
  } catch {
    /* nothing locked */
  }
  if (wentFullscreen && document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  wentFullscreen = false;
}

/** Calls `onLeave` when the full screen we asked for ends (the phone's Back, Esc). */
export function onFullscreenLeft(onLeave: () => void) {
  const handler = () => {
    if (wentFullscreen && !document.fullscreenElement) {
      wentFullscreen = false;
      onLeave();
    }
  };
  document.addEventListener("fullscreenchange", handler);
  return () => document.removeEventListener("fullscreenchange", handler);
}
