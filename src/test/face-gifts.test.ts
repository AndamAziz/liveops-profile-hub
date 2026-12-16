import { describe, expect, it } from "vitest";
import {
  FACE_GIFTS,
  blendFace,
  faceFromLandmarks,
  guessFace,
  headAnchor,
  isFaceGift,
  MAGIC_KISS,
  magicKissStep,
  mapVideoPoint,
  swingStep,
} from "@/lib/face-gifts";

/** A synthetic 478-point face mesh: a face centred at (0.5, 0.5), eyes optionally tilted. */
function mesh(opts: { tilt?: number; noseX?: number } = {}) {
  const lm = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
  const set = (ids: number[], x: number, y: number) => ids.forEach((i) => (lm[i] = { x, y }));
  const tilt = opts.tilt ?? 0;
  set([33, 133, 159, 145], 0.4, 0.45 + tilt);
  set([263, 362, 386, 374], 0.6, 0.45 - tilt);
  set([234], 0.3, 0.47);
  set([454], 0.7, 0.47);
  set([10], 0.5, 0.3);
  set([152], 0.5, 0.72);
  set([1], opts.noseX ?? 0.5, 0.53);
  set([0], 0.5, 0.6);
  set([13], 0.5, 0.62);
  set([14], 0.5, 0.622);
  set([61], 0.44, 0.63);
  set([291], 0.56, 0.63);
  set([205], 0.4, 0.56);
  set([425], 0.6, 0.56);
  return lm;
}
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

  it("reads the face mesh: eyes, mouth, chin, tilt and turn, mirrored or not", () => {
    const frame = { width: 100, height: 100 };
    const id = (p: { x: number; y: number }) => p;
    const mirror = (p: { x: number; y: number }) => ({ x: 100 - p.x, y: p.y });
    const f = faceFromLandmarks(mesh({ tilt: 0.02 }), {}, frame, id)!;
    expect(f.lx).toBeLessThan(f.rx);
    expect(f.ed).toBeCloseTo(Math.hypot(20, 4));
    // The screen-left eye sits lower: a counter-clockwise tilt.
    expect(f.roll).toBeLessThan(0);
    expect(f.w).toBeCloseTo(40);
    expect(f.h).toBeCloseTo(42);
    expect(f.my).toBeCloseTo(62.1);
    expect(f.chy).toBeCloseTo(72);
    expect(f.yaw).toBeCloseTo(0);
    const m = faceFromLandmarks(mesh({ tilt: 0.02 }), {}, frame, mirror)!;
    expect(m.lx).toBeLessThan(m.rx);
    expect(m.roll).toBeGreaterThan(0);
    const turned = faceFromLandmarks(mesh({ noseX: 0.6 }), {}, frame, id)!;
    expect(turned.yaw).toBeGreaterThan(0.5);
    expect(faceFromLandmarks(mesh({ noseX: 0.6 }), {}, frame, mirror)!.yaw).toBeLessThan(-0.5);
    expect(faceFromLandmarks([], {}, frame, id)).toBeNull();
  });

  it("reads smile, blink and an open mouth from the expressions", () => {
    const id = (p: { x: number; y: number }) => p;
    const f = faceFromLandmarks(
      mesh(),
      {
        mouthSmileLeft: 0.8,
        mouthSmileRight: 0.6,
        eyeBlinkLeft: 1,
        eyeBlinkRight: 0.9,
        jawOpen: 1.4,
      },
      { width: 100, height: 100 },
      id,
    )!;
    expect(f.smile).toBeCloseTo(0.7);
    expect(f.blink).toBeCloseTo(0.95);
    expect(f.jaw).toBe(1);
    // Lips far apart read as an open mouth even without the expression score.
    const lm = mesh();
    lm[14] = { x: 0.5, y: 0.7 };
    const open = faceFromLandmarks(lm, {}, { width: 100, height: 100 }, (p) => p)!;
    expect(open.jaw).toBeGreaterThan(0.6);
    expect(faceFromLandmarks(mesh(), {}, { width: 100, height: 100 }, (p) => p)!.jaw).toBeLessThan(
      0.1,
    );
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
    const a = headAnchor(f);
    expect(a.y).toBeLessThan(f.hy);
    expect(a.x).toBeCloseTo(f.hx);
    expect(headAnchor({ ...f, roll: Math.PI / 12 }).x).toBeGreaterThan(f.hx);
    const half = blendFace(f, { ...f, cx: f.cx + 100 }, 0.5);
    expect(half.cx).toBeCloseTo(f.cx + 50);
  });

  it("swings a hanging gift against the head's movement and settles back", () => {
    let s = { angle: 0, speed: 0 };
    for (let i = 0; i < 10; i++) s = swingStep(s.angle, s.speed, 400, 1 / 60);
    expect(s.angle).toBeLessThan(0);
    for (let i = 0; i < 600; i++) s = swingStep(s.angle, s.speed, 0, 1 / 60);
    expect(Math.abs(s.angle)).toBeLessThan(0.5);
    for (let i = 0; i < 200; i++) s = swingStep(s.angle, s.speed, 100000, 1 / 60);
    expect(s.angle).toBeGreaterThanOrEqual(-30);
  });

  it("reads a kiss (pucker, or a round o-mouth a little less)", () => {
    const frame = { width: 100, height: 100 };
    const id = (p: { x: number; y: number }) => p;
    expect(faceFromLandmarks(mesh(), { mouthPucker: 0.8 }, frame, id)!.pucker).toBeCloseTo(0.8);
    expect(faceFromLandmarks(mesh(), { mouthFunnel: 1 }, frame, id)!.pucker).toBeCloseTo(0.9);
    expect(faceFromLandmarks(mesh(), {}, frame, id)!.pucker).toBe(0);
    expect(guessFace({ left: 0, top: 0, width: 400, height: 800 }).pucker).toBe(0);
  });

  it("Magic Kiss: a held kiss back while the face is seen bursts the heart and ends soon after", () => {
    const K = MAGIC_KISS;
    const st = { puckerSince: 0, backAt: 0 };
    // Puckering before the lips landed does not count.
    expect(magicKissStep(st, 500, 1, true).phase).toBe("intro");
    expect(magicKissStep(st, K.landMs + 10, 0, true).phase).toBe("wait");
    // A short pucker is not enough; one held long enough is.
    expect(magicKissStep(st, 2500, 0.9, true).kissedBack).toBe(false);
    const back = magicKissStep(st, 2500 + K.holdMs, 0.9, true);
    expect(back.kissedBack).toBe(true);
    expect(back.phase).toBe("back");
    expect(back.endAt).toBe(2500 + K.holdMs + K.backMs);
    // Only once.
    expect(magicKissStep(st, 2800, 0.9, true).kissedBack).toBe(false);
    expect(magicKissStep(st, back.endAt - 100, 0, true).fading).toBe(true);
    expect(magicKissStep(st, back.endAt, 0, true).done).toBe(true);
  });

  it("Magic Kiss: no face seen or no kiss back means the lips fly off", () => {
    const K = MAGIC_KISS;
    const st = { puckerSince: 0, backAt: 0 };
    expect(magicKissStep(st, 3000, 1, false).kissedBack).toBe(false);
    expect(magicKissStep(st, 3000 + K.holdMs, 1, false).kissedBack).toBe(false);
    const bye = magicKissStep(st, K.waitMs + 10, 1, true);
    expect(bye.phase).toBe("bye");
    expect(bye.kissedBack).toBe(false);
    expect(bye.endAt).toBe(K.waitMs + K.byeMs);
    expect(magicKissStep(st, K.waitMs + K.byeMs, 0, true).done).toBe(true);
    expect(K.waitMs + K.byeMs).toBeLessThan(K.maxMs);
  });
});
