import { describe, expect, it } from "vitest";
import {
  COLOR_FILTERS,
  FILTER_GROUPS,
  FILTER_RECIPES,
  filtersOf,
  paintColor,
} from "@/lib/color-filters";
import { CAMERA_FX, createFxPainter } from "@/lib/camera-fx";

/** A 2D context stand-in that records the alpha of every fill. */
function fakeCtx() {
  const alphas: number[] = [];
  const ctx = {
    canvas: { width: 100, height: 100 },
    globalAlpha: 1,
    globalCompositeOperation: "source-over",
    fillStyle: "",
    strokeStyle: "",
    fillRect() {
      alphas.push(ctx.globalAlpha);
    },
    drawImage() {
      alphas.push(ctx.globalAlpha);
    },
    createRadialGradient: () => ({ addColorStop() {} }),
    createPattern: () => ({}),
    translate() {},
    setTransform() {},
    save() {},
    restore() {},
    scale() {},
    rotate() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    ellipse() {},
    quadraticCurveTo() {},
    bezierCurveTo() {},
    fill() {
      alphas.push(ctx.globalAlpha);
    },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, alphas, raw: ctx };
}

describe("colour filters", () => {
  it("has many filters, every one in a TikTok group, and keeps the old ids", () => {
    expect(COLOR_FILTERS.length).toBeGreaterThanOrEqual(35);
    for (const id of ["warm", "cool", "vivid", "pink", "fresh", "vintage", "moody", "bw"])
      expect(COLOR_FILTERS).toContain(id);
    for (const g of FILTER_GROUPS) {
      const list = filtersOf(g);
      expect(list[0]).toBe("none");
      expect(list.length).toBeGreaterThan(3);
    }
    const all = new Set(FILTER_GROUPS.flatMap((g) => filtersOf(g)));
    expect(all.size).toBe(COLOR_FILTERS.length);
    for (const k of COLOR_FILTERS)
      if (k !== "none") expect(FILTER_RECIPES[k].ops.length).toBeGreaterThan(0);
  });

  it("scales with the intensity slider and leaves the frame alone at 0", () => {
    const a = fakeCtx();
    paintColor(a.ctx, "warm", 100, 100, 80);
    const b = fakeCtx();
    paintColor(b.ctx, "warm", 100, 100, 40);
    expect(b.alphas[0]).toBeCloseTo(a.alphas[0]! / 2);
    const c = fakeCtx();
    paintColor(c.ctx, "warm", 100, 100, 0);
    expect(c.alphas).toEqual([]);
    expect(a.raw.globalAlpha).toBe(1);
    expect(a.raw.globalCompositeOperation).toBe("source-over");
  });

  it("paints every filter without throwing and never goes past full opacity", () => {
    for (const k of COLOR_FILTERS) {
      const f = fakeCtx();
      paintColor(f.ctx, k, 100, 100, 100);
      for (const v of f.alphas) expect(v).toBeLessThanOrEqual(1);
    }
  });
});

describe("camera effects", () => {
  it("draws every effect over many frames and resets the blend state", () => {
    const fx = createFxPainter();
    for (const k of CAMERA_FX) {
      const f = fakeCtx();
      for (let i = 0; i < 30; i++) fx.paint(f.ctx, k, 100, 100, 1000 + i * 33);
      expect(f.raw.globalAlpha).toBe(1);
      expect(f.raw.globalCompositeOperation).toBe("source-over");
      if (k !== "none") expect(f.alphas.length).toBeGreaterThan(0);
    }
  });
});
