import { supabase } from "@/integrations/supabase/client";
import { BackgroundError, shrinkPhoto } from "./live-background";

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
  return e instanceof BackgroundError ? e.message : "Try again";
}
