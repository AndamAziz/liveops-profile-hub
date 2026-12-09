import { describe, expect, it } from "vitest";
import {
  FACE_GIFTS,
  blendFace,
  faceAnchors,
  faceFromDetection,
  guessFace,
  isFaceGift,
  mapVideoPoint,
} from "@/lib/face-gifts";
import { artworkKeys } from "@/lib/phase2-schemas";

describe("face gifts", () => {
  it("knows its art keys, and every one is an allowed gift art key", () => {
    expect(isFaceGift("top_hat")).toBe(true);
    expect(isFaceGift("rose")).toBe(false);
    expect(isFaceGift(null)).toBe(false);
    for (const k of FACE_GIFTS) expect(artworkKeys).toContain(k);
  });

  it("maps video pixels through object-fit cover and a mirrored front camera", () => {
    const box = { left: 10, top: 20, width: 400, height: 800 };
    const frame = { width: 720, height: 1280 };
    // cover: scale = max(400/720, 800/1280) = 0.625 → 450 wide, 25px cut off each side.
    const p = mapVideoPoint({ x: 0, y: 0 }, frame, box, "cover", false);
    expect(p.x).toBeCloseTo(10 - 25);
    expect(p.y).toBeCloseTo(20);
    const m = mapVideoPoint({ x: 0, y: 0 }, frame, box, "cover", true);
    expect(m.x).toBeCloseTo(10 + 400 + 25);
    const c = mapVideoPoint({ x: 360, y: 640 }, frame, box, "contain", false);
    expect(c).toEqual({ x: 210, y: 420 });
  });

  it("reads head tilt from the eyes the same way mirrored or not", () => {
    const frame = { width: 100, height: 100 };
    const bbox = { originX: 30, originY: 30, width: 40, height: 40 };
    // The left eye sits lower than the right one: a negative (counter-clockwise) tilt.
    const kps = [
      { x: 0.4, y: 0.42 },
      { x: 0.6, y: 0.38 },
      { x: 0.5, y: 0.5 },
      { x: 0.5, y: 0.6 },
    ];
    const id = (p: { x: number; y: number }) => p;
    const f = faceFromDetection(bbox, kps, frame, id);
    expect(f.roll).toBeLessThan(0);
    expect(f.ed).toBeCloseTo(Math.hypot(20, 4));
    const mirror = (p: { x: number; y: number }) => ({ x: 100 - p.x, y: p.y });
    expect(faceFromDetection(bbox, kps, frame, mirror).roll).toBeGreaterThan(0);
  });

  it("guesses a face on the picture circle, or a selfie's usual spot", () => {
    const tile = { left: 0, top: 0, width: 400, height: 800 };
    const onAvatar = guessFace(tile, { left: 150, top: 300, width: 100, height: 100 });
    expect(onAvatar.cx).toBe(200);
    expect(onAvatar.cy).toBe(350);
    const selfie = guessFace(tile);
    expect(selfie.cx).toBe(200);
    expect(selfie.cy).toBeCloseTo(304);
  });

  it("puts the head anchor above the face, turned with the head, and blends smoothly", () => {
    const f = guessFace({ left: 0, top: 0, width: 400, height: 800 });
    const a = faceAnchors(f);
    expect(a.head.y).toBeLessThan(f.cy);
    expect(a.head.x).toBeCloseTo(f.cx);
    expect(a.cheek.x).toBeGreaterThan(f.cx);
    const tilted = faceAnchors({ ...f, roll: Math.PI / 12 });
    expect(tilted.head.x).toBeGreaterThan(f.cx);
    expect(tilted.deg).toBeCloseTo(15);
    const half = blendFace(f, { ...f, cx: f.cx + 100 }, 0.5);
    expect(half.cx).toBeCloseTo(f.cx + 50);
  });
});
