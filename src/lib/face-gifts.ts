/**
 * Face gifts land on the receiving person's face on the LIVE: a heart that kisses their cheek,
 * glasses on their eyes, a hat, flower crown or crown on their head. The face is found on the
 * viewer's own phone (src/lib/face-track.ts) from the video on that person's stage tile; with
 * the camera off (or before the detector is ready) the gift sits on their picture instead.
 */
export const FACE_GIFTS = [
  "kiss_heart",
  "cool_glasses",
  "top_hat",
  "flower_crown",
  "royal_crown",
] as const;
export type FaceGiftKey = (typeof FACE_GIFTS)[number];

/** How long one face gift stays on the LIVE. */
export const FACE_GIFT_MS = 5600;

export function isFaceGift(art: string | null | undefined): art is FaceGiftKey {
  return (FACE_GIFTS as readonly string[]).includes(art ?? "");
}

/**
 * A face in page pixels: the face box centre and size, the point between the eyes, the eye
 * distance, the mouth, and how far the head is tilted (radians, clockwise).
 */
export type Face = {
  cx: number;
  cy: number;
  w: number;
  h: number;
  ex: number;
  ey: number;
  ed: number;
  mx: number;
  my: number;
  roll: number;
};

type Rect = { left: number; top: number; width: number; height: number };
type Point = { x: number; y: number };

/** Where a face probably is when it cannot be seen: on the picture circle, or a selfie's usual spot. */
export function guessFace(tile: Rect, avatar?: Rect | null): Face {
  if (avatar && avatar.width > 0) {
    const w = avatar.width * 0.92;
    const cx = avatar.left + avatar.width / 2;
    const cy = avatar.top + avatar.height / 2;
    return faceFromBox(cx, cy, w, w * 1.08, 0);
  }
  const w = Math.min(tile.width * 0.42, tile.height * 0.3);
  return faceFromBox(tile.left + tile.width / 2, tile.top + tile.height * 0.38, w, w * 1.25, 0);
}

function faceFromBox(cx: number, cy: number, w: number, h: number, roll: number): Face {
  return {
    cx,
    cy,
    w,
    h,
    ex: cx,
    ey: cy - h * 0.12,
    ed: w * 0.42,
    mx: cx,
    my: cy + h * 0.27,
    roll,
  };
}

/**
 * Maps a detection on the video's own pixels to the page, the way the video is drawn:
 * object-fit cover or contain inside its box, and mirrored for a front camera.
 */
export function mapVideoPoint(
  p: Point,
  video: { width: number; height: number },
  box: Rect,
  fit: string,
  mirror: boolean,
): Point {
  const s =
    fit === "contain"
      ? Math.min(box.width / video.width, box.height / video.height)
      : Math.max(box.width / video.width, box.height / video.height);
  const ox = (box.width - video.width * s) / 2;
  const oy = (box.height - video.height * s) / 2;
  let x = ox + p.x * s;
  if (mirror) x = box.width - x;
  return { x: box.left + x, y: box.top + oy + p.y * s };
}

/**
 * A face from a detector's box and keypoints (eyes, nose, mouth; normalised to the frame),
 * already mapped to the page through `map`.
 */
export function faceFromDetection(
  bbox: { originX: number; originY: number; width: number; height: number },
  keypoints: { x: number; y: number }[],
  frame: { width: number; height: number },
  map: (p: Point) => Point,
): Face {
  const a = map({ x: bbox.originX, y: bbox.originY });
  const b = map({ x: bbox.originX + bbox.width, y: bbox.originY + bbox.height });
  const cx = (a.x + b.x) / 2;
  const cy = (a.y + b.y) / 2;
  const w = Math.abs(b.x - a.x);
  const h = Math.abs(b.y - a.y);
  const kp = (i: number) => {
    const k = keypoints[i];
    return k ? map({ x: k.x * frame.width, y: k.y * frame.height }) : null;
  };
  const e1 = kp(0);
  const e2 = kp(1);
  const mouth = kp(3);
  if (!e1 || !e2) return faceFromBox(cx, cy, w, h, 0);
  // The eye that is further left on screen comes first, so the tilt reads the same mirrored or not.
  const [l, r] = e1.x <= e2.x ? [e1, e2] : [e2, e1];
  const roll = Math.atan2(r.y - l.y, r.x - l.x);
  return {
    cx,
    cy,
    w,
    h,
    ex: (l.x + r.x) / 2,
    ey: (l.y + r.y) / 2,
    ed: Math.hypot(r.x - l.x, r.y - l.y),
    mx: mouth?.x ?? cx,
    my: mouth?.y ?? cy + h * 0.27,
    roll,
  };
}

/** Moves `from` a share `k` of the way to `to`, so the gift follows the face smoothly. */
export function blendFace(from: Face, to: Face, k: number): Face {
  const out = { ...from };
  for (const key of Object.keys(to) as (keyof Face)[])
    out[key] = from[key] + (to[key] - from[key]) * k;
  return out;
}

/** Anchor points (page pixels) for each kind of gift: head top, between the eyes, the cheek. */
export function faceAnchors(f: Face) {
  const up = { x: Math.sin(f.roll), y: -Math.cos(f.roll) };
  const right = { x: Math.cos(f.roll), y: Math.sin(f.roll) };
  const lift = f.h * 0.62;
  return {
    head: { x: f.cx + up.x * lift, y: f.cy + up.y * lift },
    eyes: { x: f.ex, y: f.ey },
    // The cheek on the viewer's right, between the eye line and the mouth.
    cheek: {
      x: (f.ex + f.mx) / 2 + right.x * f.w * 0.3,
      y: (f.ey + f.my) / 2 + right.y * f.w * 0.3,
    },
    deg: (f.roll * 180) / Math.PI,
  };
}
