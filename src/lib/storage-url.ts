/** Public address of a file in the public `videos` bucket (posts, stories, sounds). */
export function videosPublicUrl(path: string | null) {
  if (!path) return null;
  const base = String(process.env["SUPABASE_URL"] ?? import.meta.env["VITE_SUPABASE_URL"] ?? "");
  return `${base.replace(/\/$/, "")}/storage/v1/object/public/videos/${path
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
}
