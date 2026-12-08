import { useSyncExternalStore } from "react";
import type { ProcessorOptions, Track, TrackProcessor } from "livekit-client";

/**
 * A light "beauty" look for the publisher's camera: the picture is mixed with a soft copy of
 * itself through `lighten`, so small dark details (spots, lines, shadows) are smoothed and the
 * face looks a little brighter while edges and highlights stay sharp. The soft copy is drawn
 * at a small size and stretched back up, which keeps the cost low enough for phones.
 * The choice is remembered on this device (localStorage).
 */
const KEY = "kt-beauty";
export const BEAUTY_PROCESSOR = "kt-beauty";

const listeners = new Set<() => void>();
let current: boolean | undefined;

function read(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function setBeauty(on: boolean) {
  try {
    if (on) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    /* not remembered, still applied for this visit */
  }
  current = on;
  listeners.forEach((l) => l());
}

const snapshot = () => (current ??= read());

export function useBeauty(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    snapshot,
    () => false,
  );
}

/** Canvas capture is needed; old WebViews without it simply keep the plain camera. */
export function beautySupported(): boolean {
  return (
    typeof document !== "undefined" &&
    typeof document.createElement("canvas").captureStream === "function"
  );
}

type VideoWithFrames = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: () => void) => number;
  cancelVideoFrameCallback?: (id: number) => void;
};

/**
 * Soft copy size compared with the picture. Smoothing a small copy and stretching it back up
 * is the usual real-time trick (filtering at 1/2-1/4 size, then blending with the original).
 */
const SOFT_SCALE = 4;
/** Extra softening of the small copy, in its own pixels (about 6px on a 720p frame). */
const SOFT_BLUR = 1.5;
/** How much of the soft copy is mixed in through `lighten` (smooths dark spots and lines). */
const SMOOTH = 0.62;
/** A warm white laid over with `soft-light`: brighter, fresher skin without washing out. */
const GLOW = 0.16;
const GLOW_COLOR = "rgb(255, 238, 228)";

type Ctx2D = CanvasRenderingContext2D;

/**
 * Paints one beautified frame: the picture, its soft copy through `lighten` (only lifts
 * pixels darker than their surroundings, so edges and highlights stay sharp) and a mild warm
 * glow. Kept separate so it can be tried on a still picture.
 */
export function paintBeauty(
  ctx: Ctx2D,
  softCtx: Ctx2D,
  source: CanvasImageSource,
  w: number,
  h: number,
) {
  const soft = softCtx.canvas;
  softCtx.filter = `blur(${SOFT_BLUR}px)`;
  softCtx.drawImage(source, 0, 0, soft.width, soft.height);
  softCtx.filter = "none";
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.drawImage(source, 0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.globalAlpha = SMOOTH;
  ctx.globalCompositeOperation = "lighten";
  ctx.drawImage(soft, 0, 0, w, h);
  ctx.globalAlpha = GLOW;
  ctx.globalCompositeOperation = "soft-light";
  ctx.fillStyle = GLOW_COLOR;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}

export function createBeautyProcessor(): TrackProcessor<Track.Kind.Video> {
  let video: VideoWithFrames | null = null;
  let frame = 0;
  let timer: ReturnType<typeof setInterval> | undefined;
  let stopped = true;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const soft = document.createElement("canvas");
  const softCtx = soft.getContext("2d");
  const output = canvas.captureStream(30);

  function size(w: number, h: number) {
    if (canvas.width === w && canvas.height === h) return;
    canvas.width = w;
    canvas.height = h;
    soft.width = Math.max(1, Math.round(w / SOFT_SCALE));
    soft.height = Math.max(1, Math.round(h / SOFT_SCALE));
  }

  function draw() {
    const v = video;
    if (!v || !ctx || !softCtx || v.readyState < 2 || !v.videoWidth) return;
    const w = v.videoWidth;
    const h = v.videoHeight;
    size(w, h);
    paintBeauty(ctx, softCtx, v, w, h);
  }

  function loop() {
    if (stopped || !video) return;
    draw();
    if (video.requestVideoFrameCallback) frame = video.requestVideoFrameCallback(loop);
  }

  function start(track: MediaStreamTrack) {
    stop();
    stopped = false;
    const el = document.createElement("video") as VideoWithFrames;
    el.muted = true;
    el.playsInline = true;
    el.srcObject = new MediaStream([track]);
    video = el;
    // Start at the camera's size so the first frames are not sent at the canvas default.
    const { width, height } = track.getSettings();
    if (width && height) size(width, height);
    void el.play().catch(() => {});
    if (el.requestVideoFrameCallback) frame = el.requestVideoFrameCallback(loop);
    else timer = setInterval(draw, 1000 / 30);
  }

  function stop() {
    stopped = true;
    if (frame && video?.cancelVideoFrameCallback) video.cancelVideoFrameCallback(frame);
    frame = 0;
    if (timer) clearInterval(timer);
    timer = undefined;
    if (video) {
      video.pause();
      video.srcObject = null;
    }
    video = null;
  }

  return {
    name: BEAUTY_PROCESSOR,
    // A canvas stream always has its one video track.
    processedTrack: output.getVideoTracks()[0] as MediaStreamTrack,
    async init(opts: ProcessorOptions<Track.Kind.Video>) {
      start(opts.track);
    },
    async restart(opts: ProcessorOptions<Track.Kind.Video>) {
      start(opts.track);
    },
    async destroy() {
      stop();
      output.getTracks().forEach((t) => t.stop());
    },
  };
}
