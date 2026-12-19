import { supabase } from "@/integrations/supabase/client";
import { BackgroundError, shrinkPhoto } from "./live-background";
import { REFUSED_MESSAGE } from "./media-check";

const BUCKET = "profile-avatars";
const MAX_BYTES = 2 * 1024 * 1024;
/** Profile pictures show at most about 180 px wide; 720 px stays sharp on 3x screens. */
const AVATAR_SIDE = 720;

/**
 * Uploads a new profile photo into the person's own folder and returns its public URL.
 * Any phone photo works: it is shrunk on the device first (phone photos are usually far over
 * the bucket's 2 MB limit, and iPhones may hand over HEIC, which the bucket refuses).
 */
export async function uploadAvatar(userId: string, file: File): Promise<string> {
  const blob = await shrinkPhoto(file, AVATAR_SIDE);
  if (blob.size > MAX_BYTES) throw new BackgroundError("Picture is too large");
  const ext = blob.type === "image/webp" ? "webp" : "jpg";
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const put = () =>
    supabase.storage
      .from(BUCKET)
      .upload(path, blob, { contentType: blob.type, upsert: true, cacheControl: "31536000" });
  let r = await put();
  if (r.error) r = await put(); // one retry for a flaky phone connection
  if (r.error) throw new BackgroundError("Upload failed. Check your connection and try again.");
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Message (an i18n key) for any failure while choosing a profile photo. */
export function avatarErrorKey(e: unknown) {
  if (e instanceof Error && e.message === REFUSED_MESSAGE) return REFUSED_MESSAGE;
  return e instanceof BackgroundError ? e.message : "Try again";
}

const COVER_PREFIX = "cover-";

/**
 * Uploads a cover photo (Facebook style) into the person's own folder and returns its URL.
 * `blob` is the cropper's finished 1500x500 picture (src/lib/cover-crop.ts renderCover).
 */
export async function uploadCover(userId: string, blob: Blob): Promise<string> {
  if (blob.size > MAX_BYTES) throw new BackgroundError("Picture is too large");
  const ext = blob.type === "image/webp" ? "webp" : "jpg";
  const path = `${userId}/${COVER_PREFIX}${Date.now()}.${ext}`;
  const put = () =>
    supabase.storage
      .from(BUCKET)
      .upload(path, blob, { contentType: blob.type, upsert: true, cacheControl: "31536000" });
  let r = await put();
  if (r.error) r = await put();
  if (r.error) throw new BackgroundError("Upload failed. Check your connection and try again.");
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Removes earlier cover photos so changing it many times never piles up files. */
export async function cleanupCovers(userId: string, keep: string | null) {
  try {
    const keepName = keep?.split(`/${BUCKET}/${userId}/`)[1] ?? null;
    const list = await supabase.storage
      .from(BUCKET)
      .list(userId, { search: COVER_PREFIX, limit: 100 });
    const old = (list.data ?? [])
      .map((f) => f.name)
      .filter((n) => n.startsWith(COVER_PREFIX) && n !== keepName)
      .map((n) => `${userId}/${n}`);
    if (old.length) await supabase.storage.from(BUCKET).remove(old);
  } catch {
    /* best effort: the next change tries again */
  }
}
