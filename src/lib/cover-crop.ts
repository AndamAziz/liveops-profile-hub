import { BackgroundError, decodePhoto } from "./live-background";

/**
 * Cover photos have one standard shape everywhere: 3:1, saved at 1500x500 (the usual banner
 * size). What the person frames in the cropper is exactly what everyone sees on the profile,
 * on a phone and on a computer alike.
 */
export const COVER_RATIO = 3;
export const COVER_W = 1500;
export const COVER_H = COVER_W / COVER_RATIO;
export const MAX_ZOOM = 4;
/** The picker's photo is kept at most this big while cropping (memory on phones). */
const SOURCE_SIDE = 2400;
const MAX_BYTES = 2 * 1024 * 1024;

/** The chosen part of the photo: its centre in source pixels and the zoom (1 = as wide as fits). */
export type CoverView = { cx: number; cy: number; zoom: number };
export type CoverSource = { url: string; width: number; height: number; canvas: HTMLCanvasElement };

/** Width and height (source px) of the part of the photo the 3:1 frame shows at this zoom. */
export function cropSize(w: number, h: number, zoom: number) {
  const sw = Math.min(w, h * COVER_RATIO) / zoom;
  return { sw, sh: sw / COVER_RATIO };
}

/** Keeps the zoom between 1 and MAX_ZOOM and the frame fully inside the photo. */
export function clampView(v: CoverView, w: number, h: number): CoverView {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, Number.isFinite(v.zoom) ? v.zoom : 1));
  const { sw, sh } = cropSize(w, h, zoom);
  const cx = Math.min(w - sw / 2, Math.max(sw / 2, v.cx));
  const cy = Math.min(h - sh / 2, Math.max(sh / 2, v.cy));
  return { cx, cy, zoom };
}

/** The whole photo, centred, at zoom 1. */
export function startView(w: number, h: number): CoverView {
  return clampView({ cx: w / 2, cy: h / 2, zoom: 1 }, w, h);
}

/** Source rectangle that becomes the 1500x500 cover. */
export function sourceRect(v: CoverView, w: number, h: number) {
  const c = clampView(v, w, h);
  const { sw, sh } = cropSize(w, h, c.zoom);
  return { sx: c.cx - sw / 2, sy: c.cy - sh / 2, sw, sh };
}

/** Where the photo sits inside a frame `frameW` wide (frame px), for drawing it on screen. */
export function placement(v: CoverView, w: number, h: number, frameW: number) {
  const c = clampView(v, w, h);
  const { sw } = cropSize(w, h, c.zoom);
  const s = frameW / sw;
  const frameH = frameW / COVER_RATIO;
  return { left: frameW / 2 - c.cx * s, top: frameH / 2 - c.cy * s, width: w * s, height: h * s };
}

/** Moves the photo by a finger's movement on screen (frame px). */
export function panView(
  v: CoverView,
  dx: number,
  dy: number,
  w: number,
  h: number,
  frameW: number,
) {
  const s = frameW / cropSize(w, h, v.zoom).sw;
  return clampView({ ...v, cx: v.cx - dx / s, cy: v.cy - dy / s }, w, h);
}

/** Zooms by `factor`, keeping the photo point under (mx, my) (frame px) in place. */
export function zoomView(
  v: CoverView,
  factor: number,
  w: number,
  h: number,
  frameW: number,
  mx = frameW / 2,
  my = frameW / COVER_RATIO / 2,
) {
  const frameH = frameW / COVER_RATIO;
  const s = frameW / cropSize(w, h, v.zoom).sw;
  const px = v.cx + (mx - frameW / 2) / s;
  const py = v.cy + (my - frameH / 2) / s;
  const zoom = Math.min(MAX_ZOOM, Math.max(1, v.zoom * factor));
  const s2 = frameW / cropSize(w, h, zoom).sw;
  return clampView(
    { zoom, cx: px - (mx - frameW / 2) / s2, cy: py - (my - frameH / 2) / s2 },
    w,
    h,
  );
}

/** Reads any phone photo (HEIC included where the browser decodes it) for the cropper. */
export async function loadCoverSource(file: File): Promise<CoverSource> {
  if (file.type && !file.type.startsWith("image/")) throw new BackgroundError("Choose a picture");
  const pic = await decodePhoto(file);
  try {
    if (!pic.width || !pic.height) throw new BackgroundError("Choose a picture");
    const scale = Math.min(1, SOURCE_SIDE / Math.max(pic.width, pic.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(pic.width * scale));
    canvas.height = Math.max(1, Math.round(pic.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new BackgroundError("Try again");
    ctx.drawImage(pic.source, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.9));
    if (!blob) throw new BackgroundError("Try again");
    return {
      url: URL.createObjectURL(blob),
      width: canvas.width,
      height: canvas.height,
      canvas,
    };
  } finally {
    pic.close();
  }
}

/** Draws the framed part at the standard 1500x500 and encodes it (WebP, else JPEG). */
export async function renderCover(src: CoverSource, v: CoverView): Promise<Blob> {
  const { sx, sy, sw, sh } = sourceRect(v, src.width, src.height);
  const canvas = document.createElement("canvas");
  canvas.width = COVER_W;
  canvas.height = COVER_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new BackgroundError("Try again");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src.canvas, sx, sy, sw, sh, 0, 0, COVER_W, COVER_H);
  const encode = (type: string, q: number) =>
    new Promise<Blob | null>((done) => canvas.toBlob(done, type, q));
  const webp = await encode("image/webp", 0.86);
  let blob = webp?.type === "image/webp" ? webp : await encode("image/jpeg", 0.86);
  if (blob && blob.size > MAX_BYTES) blob = await encode("image/jpeg", 0.7);
  if (!blob) throw new BackgroundError("Try again");
  return blob;
}
