/**
 * Face gifts land on the receiving person's face on the LIVE: a heart that kisses their cheek,
 * glasses on their eyes, hats and crowns on their head, heart eyes, a cat face, a beard, a rose
 * in the mouth, a halo with wings, a Kurdish jamana. The face is read on the viewer's own phone
 * (src/lib/face-track.ts, MediaPipe Face Landmarker: 478 points plus expressions) from the video
 * on that person's stage tile; with the camera off (or before the model is ready) the gift sits
 * on their picture instead.
 */
export const FACE_GIFTS = [
  "kiss_heart",
  "cool_glasses",
  "top_hat",
  "flower_crown",
  "royal_crown",
  "heart_eyes",
  "cat_face",
  "mouth_rose",
  "big_beard",
  "jamana",
  "angel_halo",
  "magic_kiss",
] as const;
export type FaceGiftKey = (typeof FACE_GIFTS)[number];

/** How long one face gift stays on the LIVE. */
export const FACE_GIFT_MS = 5600;

export function isFaceGift(art: string | null | undefined): art is FaceGiftKey {
  return (FACE_GIFTS as readonly string[]).includes(art ?? "");
}

/**
 * A face in page pixels. Points: face centre, head top (hairline), the eye further left and
 * further right on screen, nose tip, mouth centre and upper lip, chin, the cheek on the screen's
 * right, and the temple on each side. Sizes: face width and height, eye distance, mouth width.
 * Pose and expression: roll (radians, clockwise), yaw (-1 turned to screen-left … 1
 * screen-right), and jaw (mouth open), smile and blink from 0 to 1.
 */
export type Face = {
  cx: number;
  cy: number;
  w: number;
  h: number;
  hx: number;
  hy: number;
  lx: number;
  ly: number;
  rx: number;
  ry: number;
  ed: number;
  nx: number;
  ny: number;
  mx: number;
  my: number;
  ux: number;
  uy: number;
  mw: number;
  chx: number;
  chy: number;
  kx: number;
  ky: number;
  tlx: number;
  tly: number;
  trx: number;
  try: number;
  roll: number;
  yaw: number;
  jaw: number;
  smile: number;
  blink: number;
  /** Lips pushed forward for a kiss (mouthPucker, or a round "o" mouth), 0 to 1. */
  pucker: number;
};

type Rect = { left: number; top: number; width: number; height: number };
type Point = { x: number; y: number };

/** A face built from its centre and size alone (a picture circle, or the usual selfie spot). */
export function faceFromBox(cx: number, cy: number, w: number, h: number): Face {
  const ed = w * 0.42;
  return {
    cx,
    cy,
    w,
    h,
    hx: cx,
    hy: cy - h * 0.56,
    lx: cx - ed / 2,
    ly: cy - h * 0.1,
    rx: cx + ed / 2,
    ry: cy - h * 0.1,
    ed,
    nx: cx,
    ny: cy + h * 0.08,
    mx: cx,
    my: cy + h * 0.27,
    ux: cx,
    uy: cy + h * 0.21,
    mw: w * 0.36,
    chx: cx,
    chy: cy + h * 0.5,
    kx: cx + w * 0.27,
    ky: cy + h * 0.13,
    tlx: cx - w * 0.5,
    tly: cy - h * 0.14,
    trx: cx + w * 0.5,
    try: cy - h * 0.14,
    roll: 0,
    yaw: 0,
    jaw: 0,
    smile: 0,
    blink: 0,
    pucker: 0,
  };
}

/** Where a face probably is when it cannot be seen: on the picture circle, or a selfie's usual spot. */
export function guessFace(tile: Rect, avatar?: Rect | null): Face {
  if (avatar && avatar.width > 0) {
    const w = avatar.width * 0.92;
    return faceFromBox(avatar.left + avatar.width / 2, avatar.top + avatar.height / 2, w, w * 1.08);
  }
  const w = Math.min(tile.width * 0.42, tile.height * 0.3);
  return faceFromBox(tile.left + tile.width / 2, tile.top + tile.height * 0.38, w, w * 1.25);
}

/**
 * Maps a point on the video's own pixels to the page, the way the video is drawn:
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

/** Face mesh points used here (MediaPipe's 478-point face mesh). */
const LM = {
  top: 10,
  chin: 152,
  nose: 1,
  upperLip: 0,
  lipIn1: 13,
  lipIn2: 14,
  mouthA: 61,
  mouthB: 291,
  eyeA: [33, 133, 159, 145],
  eyeB: [263, 362, 386, 374],
  edgeA: 234,
  edgeB: 454,
  cheekA: 205,
  cheekB: 425,
} as const;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * A face from face-mesh landmarks (normalised to the frame) and blendshape scores, mapped to the
 * page through `map`. Left/right always mean the screen, so a mirrored camera reads the same.
 */
export function faceFromLandmarks(
  lm: { x: number; y: number }[],
  shapes: Record<string, number>,
  frame: { width: number; height: number },
  map: (p: Point) => Point,
): Face | null {
  if (lm.length < 455) return null;
  const at = (i: number) => map({ x: lm[i]!.x * frame.width, y: lm[i]!.y * frame.height });
  const avg = (ids: readonly number[]) => {
    const ps = ids.map(at);
    return {
      x: ps.reduce((s, p) => s + p.x, 0) / ps.length,
      y: ps.reduce((s, p) => s + p.y, 0) / ps.length,
    };
  };
  const pair = (a: Point, b: Point) => (a.x <= b.x ? [a, b] : [b, a]) as [Point, Point];
  const [l, r] = pair(avg(LM.eyeA), avg(LM.eyeB));
  const [tl, tr] = pair(at(LM.edgeA), at(LM.edgeB));
  const [, cr] = pair(at(LM.cheekA), at(LM.cheekB));
  const [ma, mb] = pair(at(LM.mouthA), at(LM.mouthB));
  const top = at(LM.top);
  const chin = at(LM.chin);
  const nose = at(LM.nose);
  const lip = at(LM.upperLip);
  const m1 = at(LM.lipIn1);
  const m2 = at(LM.lipIn2);
  const w = Math.hypot(tr.x - tl.x, tr.y - tl.y);
  const h = Math.hypot(chin.x - top.x, chin.y - top.y);
  const gap = Math.hypot(m2.x - m1.x, m2.y - m1.y);
  // Yaw: where the nose sits between the two sides of the face (0.5 is straight on).
  const t = (nose.x - tl.x) / Math.max(1, tr.x - tl.x);
  const smile = ((shapes["mouthSmileLeft"] ?? 0) + (shapes["mouthSmileRight"] ?? 0)) / 2;
  const blink = ((shapes["eyeBlinkLeft"] ?? 0) + (shapes["eyeBlinkRight"] ?? 0)) / 2;
  return {
    cx: (top.x + chin.x) / 2,
    cy: (top.y + chin.y) / 2,
    w,
    h,
    hx: top.x,
    hy: top.y,
    lx: l.x,
    ly: l.y,
    rx: r.x,
    ry: r.y,
    ed: Math.hypot(r.x - l.x, r.y - l.y),
    nx: nose.x,
    ny: nose.y,
    mx: (m1.x + m2.x) / 2,
    my: (m1.y + m2.y) / 2,
    ux: lip.x,
    uy: lip.y,
    mw: Math.hypot(mb.x - ma.x, mb.y - ma.y),
    chx: chin.x,
    chy: chin.y,
    kx: cr.x,
    ky: cr.y,
    tlx: tl.x,
    tly: tl.y,
    trx: tr.x,
    try: tr.y,
    roll: Math.atan2(r.y - l.y, r.x - l.x),
    yaw: clamp((t - 0.5) * 2.4, -1, 1),
    // The expression score, or the gap between the lips (wide open ≈ 14% of the face height).
    jaw: clamp(Math.max(shapes["jawOpen"] ?? 0, (gap / Math.max(1, h) - 0.02) / 0.12), 0, 1),
    smile: clamp(smile, 0, 1),
    blink: clamp(blink, 0, 1),
    pucker: clamp(Math.max(shapes["mouthPucker"] ?? 0, (shapes["mouthFunnel"] ?? 0) * 0.9), 0, 1),
  };
}

/** Moves `from` a share `k` of the way to `to`, so the gift follows the face smoothly. */
export function blendFace(from: Face, to: Face, k: number): Face {
  const out = { ...from };
  for (const key of Object.keys(to) as (keyof Face)[])
    out[key] = from[key] + (to[key] - from[key]) * k;
  return out;
}

/** The head-top anchor: a little above the hairline, along the head's own "up". */
export function headAnchor(f: Face, lift = 0.16) {
  const up = { x: Math.sin(f.roll), y: -Math.cos(f.roll) };
  return { x: f.hx + up.x * f.h * lift, y: f.hy + up.y * f.h * lift };
}

/**
 * A spring for things that hang or stick out (beard, tassels, a rose stem): the head moving
 * sideways (px per second) swings them the other way, then they settle. Returns the new angle
 * (degrees) and its speed.
 */
export function swingStep(angle: number, speed: number, headVx: number, dt: number) {
  const target = clamp(-headVx * 0.06, -24, 24);
  const accel = (target - angle) * 60 - speed * 7;
  const v = speed + accel * dt;
  return { angle: clamp(angle + v * dt, -30, 30), speed: v };
}

/**
 * Magic Kiss timing (ms from the start): glossy lips fly in and kiss the cheek (lands by
 * `landMs`), then wait for the person to kiss back until `waitMs`. A pucker of at least
 * `pucker` held `holdMs` (only while the face is really seen) is a kiss back: a big heart
 * bursts from their mouth and the gift ends `backMs` later. Without one the lips wave goodbye
 * and fly off (`byeMs`). Everything fades out over the last `fadeMs`.
 */
export const MAGIC_KISS = {
  landMs: 1900,
  waitMs: 6400,
  byeMs: 1000,
  backMs: 2800,
  fadeMs: 500,
  maxMs: 9500,
  pucker: 0.42,
  holdMs: 150,
} as const;

export type MagicKissState = { puckerSince: number; backAt: number };
export type MagicKissPhase = "intro" | "wait" | "back" | "bye";

/** One step of the Magic Kiss: its phase now, whether a kiss back just happened, and when it ends. */
export function magicKissStep(
  st: MagicKissState,
  t: number,
  pucker: number,
  live: boolean,
): { phase: MagicKissPhase; kissedBack: boolean; endAt: number; fading: boolean; done: boolean } {
  const K = MAGIC_KISS;
  let kissedBack = false;
  if (!st.backAt && t >= K.landMs && t < K.waitMs) {
    if (live && pucker >= K.pucker) {
      if (!st.puckerSince) st.puckerSince = t;
      if (t - st.puckerSince >= K.holdMs) {
        st.backAt = t;
        kissedBack = true;
      }
    } else st.puckerSince = 0;
  }
  const endAt = st.backAt ? st.backAt + K.backMs : K.waitMs + K.byeMs;
  const phase: MagicKissPhase = st.backAt
    ? "back"
    : t < K.landMs
      ? "intro"
      : t < K.waitMs
        ? "wait"
        : "bye";
  return { phase, kissedBack, endAt, fading: t >= endAt - K.fadeMs, done: t >= endAt };
}
