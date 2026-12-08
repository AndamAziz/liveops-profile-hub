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

/** Soft copy size compared with the picture: 1/6 is a gentle smoothing, not a blur. */
const SOFT_SCALE = 6;
/** How much of the soft copy is mixed in. */
const STRENGTH = 0.5;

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
    softCtx.drawImage(v, 0, 0, soft.width, soft.height);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(v, 0, 0, w, h);
    ctx.globalAlpha = STRENGTH;
    ctx.globalCompositeOperation = "lighten";
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(soft, 0, 0, w, h);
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
