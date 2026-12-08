import { supabase } from "@/integrations/supabase/client";
import { authenticatedApi } from "./community-queries";

/** The host's last LIVE background picture, offered again on the next Go LIVE. */
const KEY = "kt-live-background";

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

/** Shrinks a photo to at most 1280 px on its long side as WebP (JPEG where WebP is missing). */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const encode = (type: string) =>
    new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.82));
  const webp = await encode("image/webp");
  const blob = webp?.type === "image/webp" ? webp : await encode("image/jpeg");
  if (!blob) throw new Error("Unsupported picture");
  return blob;
}

/** Uploads a background picture into the host's own avatar folder and returns its public URL. */
export async function uploadLiveBackground(userId: string, file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Choose a picture");
  const blob = await shrink(file);
  if (blob.size > 2 * 1024 * 1024) throw new Error("Picture is too large");
  const ext = blob.type === "image/webp" ? "webp" : "jpg";
  const path = `${userId}/live-bg-${Date.now()}.${ext}`;
  const r = await supabase.storage
    .from("profile-avatars")
    .upload(path, blob, { contentType: blob.type, upsert: false });
  if (r.error) throw r.error;
  return supabase.storage.from("profile-avatars").getPublicUrl(path).data.publicUrl;
}

/** Sets (or with null removes) the picture viewers see behind the host while the camera is off. */
export async function setRoomBackground(roomId: string, url: string | null) {
  await authenticatedApi("live/interactions", {
    op: "engage",
    roomId,
    kind: "background",
    background: url,
  });
}
