/**
 * Photo posts and photo stories with a sound become videos on the server; the phone first lays each
 * photo out as a 720x1280 picture: the whole photo in the middle over a soft, darkened copy of
 * itself (like the story viewer), so nothing is cropped and no black bars show. The blur is made by
 * drawing a tiny copy and scaling it up, since Safari has no canvas filter.
 */
export const FRAME_W = 720;
export const FRAME_H = 1280;

/** Photos people can choose (iPhone hands HEIC photos over as JPEG when JPEG is accepted). */
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

export function isPhoto(file: Blob) {
  return file.type.startsWith("image/");
}

type Drawable = { source: CanvasImageSource; width: number; height: number; done: () => void };

async function decode(file: Blob): Promise<Drawable> {
  if (typeof createImageBitmap === "function") {
    try {
      const b = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: b, width: b.width, height: b.height, done: () => b.close() };
    } catch {
      // Older browsers: the <img> path below.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("This photo can't be used"));
      img.src = url;
    });
    return {
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      done: () => URL.revokeObjectURL(url),
    };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}

/** Where a w×h picture sits inside the frame: contained (whole) or covering it. */
export function fitRect(w: number, h: number, mode: "contain" | "cover", W = FRAME_W, H = FRAME_H) {
  const scale = mode === "contain" ? Math.min(W / w, H / h) : Math.max(W / w, H / h);
  const dw = w * scale;
  const dh = h * scale;
  return { x: (W - dw) / 2, y: (H - dh) / 2, w: dw, h: dh };
}

/** One photo as the 720x1280 JPEG the server makes the video from. */
export async function composeFrame(file: Blob): Promise<Blob> {
  const img = await decode(file);
  try {
    if (!img.width || !img.height) throw new Error("This photo can't be used");
    const canvas = document.createElement("canvas");
    canvas.width = FRAME_W;
    canvas.height = FRAME_H;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("This photo can't be used");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    // The soft backdrop: a tiny copy scaled up reads as a strong blur on every browser.
    const tiny = document.createElement("canvas");
    tiny.width = 18;
    tiny.height = 32;
    const tctx = tiny.getContext("2d");
    if (tctx) {
      const c = fitRect(img.width, img.height, "cover", tiny.width, tiny.height);
      tctx.drawImage(img.source, c.x, c.y, c.w, c.h);
      ctx.drawImage(tiny, 0, 0, FRAME_W, FRAME_H);
    }
    ctx.fillStyle = "rgba(0,0,0,0.38)";
    ctx.fillRect(0, 0, FRAME_W, FRAME_H);
    const r = fitRect(img.width, img.height, "contain");
    ctx.drawImage(img.source, r.x, r.y, r.w, r.h);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.86),
    );
    if (!blob) throw new Error("This photo can't be used");
    return blob;
  } finally {
    img.done();
  }
}
