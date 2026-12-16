import { describe, expect, it } from "vitest";
import {
  COVER_H,
  COVER_W,
  clampView,
  panView,
  placement,
  sourceRect,
  startView,
  zoomView,
} from "@/lib/cover-crop";

describe("cover photo crop maths", () => {
  it("uses the standard 3:1 size", () => {
    expect([COVER_W, COVER_H]).toEqual([1500, 500]);
  });

  it("starts with the widest 3:1 strip, centred", () => {
    // Portrait phone photo 1000x2000: full width, 333 px high, in the middle.
    const r = sourceRect(startView(1000, 2000), 1000, 2000);
    expect(r.sw).toBe(1000);
    expect(r.sh).toBeCloseTo(333.33, 1);
    expect(r.sx).toBe(0);
    expect(r.sy).toBeCloseTo(833.33, 1);
    // Very wide panorama 6000x1000: full height, 3000 wide, centred.
    const p = sourceRect(startView(6000, 1000), 6000, 1000);
    expect([p.sx, p.sy, p.sw, p.sh]).toEqual([1500, 0, 3000, 1000]);
  });

  it("never lets the frame leave the photo or zoom out past it", () => {
    const v = clampView({ cx: -500, cy: 99999, zoom: 0.2 }, 1000, 2000);
    expect(v.zoom).toBe(1);
    const r = sourceRect(v, 1000, 2000);
    expect(r.sx).toBe(0);
    expect(r.sy + r.sh).toBeCloseTo(2000, 5);
    expect(clampView({ cx: 500, cy: 500, zoom: 50 }, 1000, 2000).zoom).toBe(4);
  });

  it("moves with the finger", () => {
    const v = startView(1000, 2000);
    // Frame 300 px wide shows 1000 source px: 1 screen px = 3.33 source px. Drag down 30 px.
    const moved = panView(v, 0, 30, 1000, 2000, 300);
    expect(moved.cy).toBeCloseTo(v.cy - 100, 5);
    const place = placement(moved, 1000, 2000, 300);
    expect(place.width).toBeCloseTo(300, 5);
    expect(place.left).toBeCloseTo(0, 5);
  });

  it("zooms around the pinch point", () => {
    const v = startView(3000, 1000);
    // Zoom 2x around the frame's left edge: the photo's left edge stays there.
    const z = zoomView(v, 2, 3000, 1000, 300, 0, 50);
    expect(z.zoom).toBe(2);
    expect(sourceRect(z, 3000, 1000).sx).toBeCloseTo(0, 5);
  });
});
