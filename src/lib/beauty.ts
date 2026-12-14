import { useSyncExternalStore } from "react";
import type { ProcessorOptions, Track, TrackProcessor } from "livekit-client";
import type { FaceLandmarker } from "@mediapipe/tasks-vision";
import {
  CAMERA_MASKS,
  drawHidden,
  drawMask,
  drawMosaic,
  maskPose,
  type CameraMask,
} from "./camera-masks";
import { blendFace, faceFromLandmarks, type Face } from "./face-gifts";
import { loadFaceLandmarker, nextStamp } from "./face-track";
import { COLOR_FILTERS, DEFAULT_INTENSITY, paintColor, type ColorFilter } from "./color-filters";
import { CAMERA_FX, createFxPainter, type CameraFx } from "./camera-fx";
import { cameraFps, isPhone } from "./device-heat";

export { COLOR_FILTERS, paintColor, type ColorFilter };

/**
 * A light "beauty" look for the publisher's camera: the picture is mixed with a soft copy of
 * itself through `lighten`, so small dark details (spots, lines, shadows) are smoothed and the
 * face looks a little brighter while edges and highlights stay sharp. The soft copy is drawn
 * at a small size and stretched back up, which keeps the cost low enough for phones.
 * The choice is remembered on this device (localStorage).
 *
 * The same processor also draws the special `glow` look (extra smoothing and light on the face
 * only, found with MediaPipe on the publisher's own phone) and the fun masks of camera-masks.ts.
 */
const KEY = "kt-beauty";
const MASK_KEY = "kt-mask";
const COLOR_KEY = "kt-color";
export const BEAUTY_PROCESSOR = "kt-beauty";

/** Beauty level: `natural` (the default look), `glow` (the special face look) or off. */
export const BEAUTY_LEVELS = ["off", "natural", "glow"] as const;
export type BeautyLevel = (typeof BEAUTY_LEVELS)[number];
export type CameraLook = {
  beauty: BeautyLevel;
  mask: CameraMask;
  filter: ColorFilter;
  /** Filter intensity, TikTok's 0-100 slider (80 = as designed). */
  intensity: number;
  /** Beauty sliders, 0-100: skin smoothing and brightening. */
  smooth: number;
  bright: number;
  /** A moving effect drawn over the picture. */
  fx: CameraFx;
};
const FX_KEY = "kt-fx";
const LEVEL_KEY = "kt-color-level";
const SMOOTH_KEY = "kt-smooth";
const BRIGHT_KEY = "kt-bright";
export const DEFAULT_SMOOTH = 60;
export const DEFAULT_BRIGHT = 40;

function num(v: string | null, fallback: number): number {
  const n = v === null ? NaN : Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : fallback;
}

const listeners = new Set<() => void>();
let current: CameraLook | undefined;

const BASE = {
  intensity: DEFAULT_INTENSITY,
  smooth: DEFAULT_SMOOTH,
  bright: DEFAULT_BRIGHT,
  fx: "none" as CameraFx,
};

function read(): CameraLook {
  if (typeof window === "undefined")
    return { beauty: "off", mask: "none", filter: "none", ...BASE };
  try {
    const b = localStorage.getItem(KEY);
    // Natural is on by default; "1" is how the old on/off switch remembered it.
    const beauty: BeautyLevel = b === "off" ? "off" : b === "glow" ? "glow" : "natural";
    const m = localStorage.getItem(MASK_KEY) as CameraMask | null;
    const c = localStorage.getItem(COLOR_KEY) as ColorFilter | null;
    const fx = localStorage.getItem(FX_KEY) as CameraFx | null;
    return {
      beauty,
      mask: m && CAMERA_MASKS.includes(m) ? m : "none",
      filter: c && COLOR_FILTERS.includes(c) ? c : "none",
      intensity: num(localStorage.getItem(LEVEL_KEY), DEFAULT_INTENSITY),
      smooth: num(localStorage.getItem(SMOOTH_KEY), DEFAULT_SMOOTH),
      bright: num(localStorage.getItem(BRIGHT_KEY), DEFAULT_BRIGHT),
      fx: fx && CAMERA_FX.includes(fx) ? fx : "none",
    };
  } catch {
    return { beauty: "natural", mask: "none", filter: "none", ...BASE };
  }
}

export function getCameraLook(): CameraLook {
  return (current ??= read());
}

export function setCameraLook(next: Partial<CameraLook>) {
  const look = { ...getCameraLook(), ...next };
  try {
    localStorage.setItem(KEY, look.beauty);
    if (look.mask === "none") localStorage.removeItem(MASK_KEY);
    else localStorage.setItem(MASK_KEY, look.mask);
    if (look.filter === "none") localStorage.removeItem(COLOR_KEY);
    else localStorage.setItem(COLOR_KEY, look.filter);
    if (look.fx === "none") localStorage.removeItem(FX_KEY);
    else localStorage.setItem(FX_KEY, look.fx);
    localStorage.setItem(LEVEL_KEY, String(look.intensity));
    localStorage.setItem(SMOOTH_KEY, String(look.smooth));
    localStorage.setItem(BRIGHT_KEY, String(look.bright));
  } catch {
    /* not remembered, still applied for this visit */
  }
  current = look;
  listeners.forEach((l) => l());
}

/** Kept for the old switch: on = natural beauty, off = no beauty. */
export function setBeauty(on: boolean) {
  setCameraLook({ beauty: on ? "natural" : "off" });
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

const OFF: CameraLook = { beauty: "off", mask: "none", filter: "none", ...BASE };

export function useCameraLook(): CameraLook {
  return useSyncExternalStore(subscribe, getCameraLook, () => OFF);
}

/** True when the look needs the processor (beauty, a colour filter or a mask). */
export function lookNeedsProcessor(look: CameraLook): boolean {
  return (
    look.beauty !== "off" || look.mask !== "none" || look.filter !== "none" || look.fx !== "none"
  );
}

/** True while any camera filter (beauty, colour or a mask) is on, so the processor runs. */
export function useBeauty(): boolean {
  return lookNeedsProcessor(useCameraLook());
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
const SMOOTH = 0.5;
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
  smooth = DEFAULT_SMOOTH,
  bright = DEFAULT_BRIGHT,
  /** Re-blur the soft copy this frame (the processor does it every other frame: skin moves
   * slowly, and the blur is the costly part on phones). */
  refreshSoft = true,
) {
  const soft = softCtx.canvas;
  if (refreshSoft) {
    softCtx.filter = `blur(${SOFT_BLUR}px)`;
    softCtx.drawImage(source, 0, 0, soft.width, soft.height);
    softCtx.filter = "none";
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.drawImage(source, 0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  // The sliders scale the designed amounts (60 smoothing = 0.5, 40 brightening = 0.16).
  ctx.globalAlpha = Math.min(0.85, (SMOOTH * smooth) / DEFAULT_SMOOTH);
  ctx.globalCompositeOperation = "lighten";
  ctx.drawImage(soft, 0, 0, w, h);
  ctx.globalAlpha = Math.min(0.42, (GLOW * bright) / DEFAULT_BRIGHT);
  ctx.globalCompositeOperation = "soft-light";
  ctx.fillStyle = GLOW_COLOR;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}

/**
 * The special look on top of the natural one: the face alone (feathered oval) gets a softer
 * skin pass and a warm light, like a ring light, while hair, eyes' surroundings and the room
 * keep their detail. Without a face it adds a gentle overall glow.
 */
export function paintGlow(
  ctx: Ctx2D,
  featherCtx: Ctx2D,
  softCtx: Ctx2D,
  source: CanvasImageSource,
  w: number,
  h: number,
  face: Face | null,
) {
  if (!face) {
    ctx.globalAlpha = 0.12;
    ctx.globalCompositeOperation = "soft-light";
    ctx.fillStyle = "rgb(255, 240, 232)";
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    return;
  }
  const fc = featherCtx.canvas;
  const sx = fc.width / w;
  const cx = face.cx * sx;
  const cy = face.cy * sx;
  const r = Math.max(face.w, face.h) * 0.62 * sx;
  // A stronger soft copy, kept only inside a feathered oval around the face.
  featherCtx.globalCompositeOperation = "source-over";
  featherCtx.clearRect(0, 0, fc.width, fc.height);
  featherCtx.filter = "blur(2.5px)";
  featherCtx.drawImage(softCtx.canvas, 0, 0, fc.width, fc.height);
  featherCtx.filter = "none";
  const mask = featherCtx.createRadialGradient(cx, cy, r * 0.45, cx, cy, r);
  mask.addColorStop(0, "rgba(0,0,0,1)");
  mask.addColorStop(1, "rgba(0,0,0,0)");
  featherCtx.globalCompositeOperation = "destination-in";
  featherCtx.fillStyle = mask;
  featherCtx.fillRect(0, 0, fc.width, fc.height);
  featherCtx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 0.7;
  ctx.globalCompositeOperation = "lighten";
  ctx.drawImage(fc, 0, 0, w, h);
  // Warm light on the face, brightest in the middle.
  const fx = face.cx;
  const fy = face.cy;
  const fr = Math.max(face.w, face.h) * 0.75;
  const light = ctx.createRadialGradient(fx, fy - fr * 0.1, fr * 0.1, fx, fy, fr);
  light.addColorStop(0, "rgba(255, 236, 224, 0.55)");
  light.addColorStop(1, "rgba(255, 236, 224, 0)");
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "soft-light";
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, w, h);
  const lift = ctx.createRadialGradient(fx, fy, fr * 0.1, fx, fy, fr * 0.9);
  lift.addColorStop(0, "rgba(255, 248, 244, 0.14)");
  lift.addColorStop(1, "rgba(255, 248, 244, 0)");
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = lift;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "source-over";
}

/** How long a lost face keeps its last place before a mask hides the whole picture. */
const FACE_HOLD_MS = 700;

export function createBeautyProcessor(): TrackProcessor<Track.Kind.Video> {
  let video: VideoWithFrames | null = null;
  let frame = 0;
  let timer: ReturnType<typeof setInterval> | undefined;
  let stopped = true;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const soft = document.createElement("canvas");
  const softCtx = soft.getContext("2d");
  const feather = document.createElement("canvas");
  const featherCtx = feather.getContext("2d");
  const tinyCtx = document.createElement("canvas").getContext("2d");
  // Frames go out at the camera's own rate (24 on phones), never more.
  const output = canvas.captureStream(cameraFps());
  const fx = createFxPainter();
  let tick = 0;
  /** Running average of one frame's drawing time, in ms. */
  let cost = 0;
  // Face tracking, only while the glow look or a mask needs it.
  let model: FaceLandmarker | null = null;
  let modelState: "idle" | "loading" | "ready" | "failed" = "idle";
  let target: Face | null = null;
  let face: Face | null = null;
  let faceAt = 0;
  let nextDetect = 0;

  function track(v: HTMLVideoElement, w: number, h: number, now: number) {
    if (modelState === "idle") {
      modelState = "loading";
      void loadFaceLandmarker().then((m) => {
        model = m;
        modelState = m ? "ready" : "failed";
      });
    }
    if (model && now >= nextDetect) {
      const t0 = performance.now();
      try {
        const r = model.detectForVideo(v, nextStamp(now));
        const lm = r.faceLandmarks[0];
        const shapes: Record<string, number> = {};
        for (const c of r.faceBlendshapes[0]?.categories ?? []) shapes[c.categoryName] = c.score;
        const f = lm ? faceFromLandmarks(lm, shapes, { width: w, height: h }, (p) => p) : null;
        if (f) {
          target = f;
          faceAt = now;
        }
      } catch {
        model = null;
        modelState = "failed";
      }
      // Slow phones look less often (3x the detection time, 70-220ms).
      // Phones look at most ten times a second: a mask or glow still follows the face, and the
      // face model (the heaviest step) runs a third less often.
      nextDetect =
        now + Math.min(220, Math.max(isPhone() ? 100 : 70, (performance.now() - t0) * 3));
    }
    if (target) face = face ? blendFace(face, target, 0.5) : target;
    if (now - faceAt > FACE_HOLD_MS) face = null;
  }

  function size(w: number, h: number) {
    if (canvas.width === w && canvas.height === h) return;
    canvas.width = w;
    canvas.height = h;
    soft.width = Math.max(1, Math.round(w / SOFT_SCALE));
    soft.height = Math.max(1, Math.round(h / SOFT_SCALE));
    feather.width = Math.max(1, Math.round(w / 2));
    feather.height = Math.max(1, Math.round(h / 2));
  }

  function draw() {
    const v = video;
    if (!v || !ctx || !softCtx || v.readyState < 2 || !v.videoWidth) return;
    const w = v.videoWidth;
    const h = v.videoHeight;
    size(w, h);
    const look = getCameraLook();
    const now = performance.now();
    if (look.beauty === "glow" || look.mask !== "none") track(v, w, h, now);
    else {
      target = null;
      face = null;
    }
    if (look.beauty === "off") {
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.drawImage(v, 0, 0, w, h);
    } else {
      // The blur is the costly part: every other frame, or every third while drawing is slow
      // (a warm or older phone), so the processor eases off by itself.
      const every = cost > 12 ? 3 : 2;
      paintBeauty(ctx, softCtx, v, w, h, look.smooth, look.bright, tick++ % every === 0);
    }
    if (look.beauty === "glow" && featherCtx) paintGlow(ctx, featherCtx, softCtx, v, w, h, face);
    paintColor(ctx, look.filter, w, h, look.intensity);
    if (look.mask !== "none" && tinyCtx) {
      // A mask never lets a face through: until a face is found (or without face tracking),
      // the whole picture stays blurred.
      if (!face) drawHidden(ctx, tinyCtx, v, w, h);
      else {
        const pose = maskPose(face);
        if (look.mask === "blur") drawMosaic(ctx, tinyCtx, v, pose);
        else drawMask(ctx, look.mask, pose);
      }
    }
    // Effects come last, so a mirror only ever copies the masked picture.
    fx.paint(ctx, look.fx, w, h, now);
  }

  function loop() {
    if (stopped || !video) return;
    const t0 = performance.now();
    draw();
    cost = cost * 0.9 + (performance.now() - t0) * 0.1;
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
