/**
 * Gifts drawn as full-colour 3D pictures (512×512 WebP with a soft shadow, transparent around
 * the object) in public/gifts/art; they stay inside the same 64×64 SVG box, so every place that
 * sizes or animates `.gift-art svg` keeps working. Raise PHOTO_ART_VERSION when a picture changes.
 */
export const PHOTO_ART = new Set([
  "nergiz",
  "mota",
  "tea",
  "rose",
  "pomegranate",
  "kew",
  "klaw",
  "kiss_heart",
  "daf",
  "tembur",
  "heart_eyes",
  "cool_glasses",
]);
const PHOTO_ART_VERSION = 1;

export function photoArt(artKey: string): string {
  return `/gifts/art/${artKey}.webp?v=${PHOTO_ART_VERSION}`;
}
