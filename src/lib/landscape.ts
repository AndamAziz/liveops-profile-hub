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

/**
 * While the page is turned with CSS (html.kt-land on an upright phone), the browser still
 * scrolls lists along the phone's own axes, so a swipe through the gifts or the comments went
 * nowhere. This moves the nearest scrollable box under the finger in the turned page's own
 * terms (rotate(90deg): a finger moving left on the glass moves down in the page), with a
 * short glide after the finger lifts. Taps are untouched: nothing happens until the finger
 * has moved 6px.
 */
export function turnedScroll() {
  if (typeof document === "undefined") return () => {};
  const portrait = () => matchMedia("(orientation: portrait)").matches;
  let box: HTMLElement | null = null;
  let lastX = 0;
  let lastY = 0;
  let lastT = 0;
  let moved = false;
  let vx = 0;
  let vy = 0;
  let glide = 0;
  const scroller = (el: Element | null): HTMLElement | null => {
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      if (!(n instanceof HTMLElement)) continue;
      const s = getComputedStyle(n);
      const y = /(auto|scroll)/.test(s.overflowY) && n.scrollHeight > n.clientHeight + 1;
      const x = /(auto|scroll)/.test(s.overflowX) && n.scrollWidth > n.clientWidth + 1;
      if (x || y) return n;
    }
    return null;
  };
  const start = (e: TouchEvent) => {
    cancelAnimationFrame(glide);
    box = null;
    if (!document.documentElement.classList.contains("kt-land") || !portrait()) return;
    const t = e.touches[0];
    if (!t || e.touches.length > 1) return;
    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest("input, textarea, [data-turned-native]")) return;
    box = scroller(target);
    lastX = t.clientX;
    lastY = t.clientY;
    lastT = performance.now();
    moved = false;
    vx = vy = 0;
  };
  const move = (e: TouchEvent) => {
    const t = e.touches[0];
    if (!box || !t) return;
    const dx = t.clientX - lastX;
    const dy = t.clientY - lastY;
    if (!moved && Math.hypot(dx, dy) < 6) return;
    moved = true;
    e.preventDefault();
    // Turned page (rotate(90deg)): its down is the glass's left, its right the glass's down.
    const pageDown = -dx;
    const pageRight = dy;
    box.scrollTop -= pageDown;
    box.scrollLeft -= pageRight;
    const now = performance.now();
    const dt = Math.max(1, now - lastT);
    vy = (-pageDown / dt) * 0.8 + vy * 0.2;
    vx = (-pageRight / dt) * 0.8 + vx * 0.2;
    lastX = t.clientX;
    lastY = t.clientY;
    lastT = now;
  };
  const end = () => {
    const el = box;
    box = null;
    if (!el || !moved || performance.now() - lastT > 90) return;
    let prev = performance.now();
    const step = (now: number) => {
      const dt = now - prev;
      prev = now;
      el.scrollTop += vy * dt;
      el.scrollLeft += vx * dt;
      const decay = Math.pow(0.995, dt);
      vy *= decay;
      vx *= decay;
      if (Math.abs(vy) + Math.abs(vx) > 0.02) glide = requestAnimationFrame(step);
    };
    glide = requestAnimationFrame(step);
  };
  // Suppress the click a scrolling finger would otherwise give the gift under it.
  const click = (e: MouseEvent) => {
    if (moved) {
      e.preventDefault();
      e.stopPropagation();
      moved = false;
    }
  };
  document.addEventListener("touchstart", start, { capture: true, passive: true });
  document.addEventListener("touchmove", move, { capture: true, passive: false });
  document.addEventListener("touchend", end, { capture: true, passive: true });
  document.addEventListener("touchcancel", end, { capture: true, passive: true });
  document.addEventListener("click", click, true);
  return () => {
    cancelAnimationFrame(glide);
    document.removeEventListener("touchstart", start, true);
    document.removeEventListener("touchmove", move, true);
    document.removeEventListener("touchend", end, true);
    document.removeEventListener("touchcancel", end, true);
    document.removeEventListener("click", click, true);
  };
}
