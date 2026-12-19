import { supabase } from "@/integrations/supabase/client";
import { authenticatedApi } from "./community-queries";
import { REFUSED_MESSAGE } from "./media-check";

/** The host's last LIVE background picture, offered again on the next Go LIVE. */
const KEY = "kt-live-background";
const BUCKET = "profile-avatars";
const PREFIX = "live-bg-";
const MAX_BYTES = 2 * 1024 * 1024;

export function lastLiveBackground(): string | null {
  try {
    return typeof window === "undefined" ? null : localStorage.getItem(KEY);
  } catch {
    return null;
  }
}
export function rememberLiveBackground(url: string | null) {
  try {
    if (url) localStorage.setItem(KEY, url);
    else localStorage.removeItem(KEY);
  } catch {
    /* private mode */
  }
}

/** Error whose message is an i18n key shown to the host. */
export class BackgroundError extends Error {}

/** Resolves true when the picture still loads (old ones are removed from storage). */
export function backgroundExists(url: string): Promise<boolean> {
  return new Promise((done) => {
    const img = new Image();
    const timer = window.setTimeout(() => done(true), 8000);
    img.onload = () => {
      window.clearTimeout(timer);
      done(true);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      done(false);
    };
    img.src = url;
  });
}

export type Drawable = {
  source: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
};

/** Decodes a photo; createImageBitmap first, the <img> element where it is missing or fails. */
export async function decodePhoto(file: Blob): Promise<Drawable> {
  if (typeof createImageBitmap === "function") {
    try {
      const b = await createImageBitmap(file);
      return { source: b, width: b.width, height: b.height, close: () => b.close() };
    } catch {
      /* fall through to <img> */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return {
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      close: () => URL.revokeObjectURL(url),
    };
  } catch {
    URL.revokeObjectURL(url);
    throw new BackgroundError("This picture type is not supported. Choose a JPG or PNG photo.");
  }
}

/**
 * Shrinks a photo to at most `maxSide` px on its long side as WebP (JPEG where WebP is missing),
 * so any phone photo (often 3-8 MB, or HEIC on iPhone) fits the 2 MB storage limit.
 */
export async function shrinkPhoto(file: File, maxSide = 1280): Promise<Blob> {
  if (file.type && !file.type.startsWith("image/")) throw new BackgroundError("Choose a picture");
  const pic = await decodePhoto(file);
  try {
    if (!pic.width || !pic.height) throw new BackgroundError("Choose a picture");
    const scale = Math.min(1, maxSide / Math.max(pic.width, pic.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(pic.width * scale));
    canvas.height = Math.max(1, Math.round(pic.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new BackgroundError("Try again");
    ctx.drawImage(pic.source, 0, 0, canvas.width, canvas.height);
    const encode = (type: string, q: number) =>
      new Promise<Blob | null>((done) => canvas.toBlob(done, type, q));
    const webp = await encode("image/webp", 0.82);
    let blob = webp?.type === "image/webp" ? webp : await encode("image/jpeg", 0.82);
    if (blob && blob.size > MAX_BYTES) blob = await encode("image/jpeg", 0.6);
    if (!blob) throw new BackgroundError("Try again");
    return blob;
  } finally {
    pic.close();
  }
}

/** File name of one of the host's own pictures, or null for any other URL. */
function ownName(userId: string, url: string | null | undefined) {
  const tail = url?.split(`/${BUCKET}/${userId}/`)[1];
  return tail && !tail.includes("/") ? tail : null;
}

/**
 * Removes the host's earlier background pictures so changing it many times never piles up
 * files; the pictures named in `keep` (the new one and the one still on air) stay.
 */
export async function cleanupLiveBackgrounds(userId: string, keep: (string | null | undefined)[]) {
  try {
    const keepNames = new Set(keep.map((u) => ownName(userId, u)).filter(Boolean));
    const list = await supabase.storage.from(BUCKET).list(userId, { search: PREFIX, limit: 100 });
    const old = (list.data ?? [])
      .map((f) => f.name)
      .filter((n) => n.startsWith(PREFIX) && !keepNames.has(n))
      .map((n) => `${userId}/${n}`);
    if (old.length) await supabase.storage.from(BUCKET).remove(old);
  } catch {
    /* best effort: the next change tries again */
  }
}

/** Uploads a background picture into the host's own avatar folder and returns its public URL. */
export async function uploadLiveBackground(userId: string, file: File): Promise<string> {
  if (file.type && !file.type.startsWith("image/")) throw new BackgroundError("Choose a picture");
  const blob = await shrinkPhoto(file);
  if (blob.size > MAX_BYTES) throw new BackgroundError("Picture is too large");
  const ext = blob.type === "image/webp" ? "webp" : "jpg";
  const path = `${userId}/${PREFIX}${Date.now()}.${ext}`;
  const put = () =>
    supabase.storage
      .from(BUCKET)
      .upload(path, blob, { contentType: blob.type, upsert: true, cacheControl: "31536000" });
  let r = await put();
  if (r.error) r = await put(); // one retry for a flaky phone connection
  if (r.error) throw new BackgroundError("Upload failed. Check your connection and try again.");
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Sets (or with null removes) the picture viewers see behind the host while the camera is off. */
export async function setRoomBackground(roomId: string, url: string | null) {
  try {
    await authenticatedApi("live/interactions", {
      op: "engage",
      roomId,
      kind: "background",
      background: url,
    });
  } catch (e) {
    if (e instanceof Error && e.message === "reason:media_refused")
      throw new BackgroundError(REFUSED_MESSAGE);
    throw new BackgroundError("Could not set the picture on your LIVE. Try again.");
  }
}

/** Message for the host from any failure while choosing a picture. */
export function backgroundErrorKey(e: unknown) {
  return e instanceof BackgroundError ? e.message : "Try again";
}
