/**
 * Colour filters for the camera you publish, grouped like TikTok's Filters panel (Portrait,
 * Landscape, Food, Vibe) with an intensity slider (TikTok starts filters at 80).
 *
 * Every filter is a short recipe of canvas blend operations only (no ctx.filter, which Safari
 * lacks), so it looks the same on every phone and stays cheap enough for 30 fps:
 * - `fill`: a colour laid over the frame through a blend mode,
 * - `self`: the frame drawn over itself (overlay = more contrast and colour),
 * - `vignette`: darker edges, `grain`: moving film grain.
 * Alphas are designed for intensity 80; the slider scales them (0 = off, 100 = 1.25x).
 */
export const FILTER_GROUPS = ["portrait", "landscape", "food", "vibe"] as const;
export type FilterGroup = (typeof FILTER_GROUPS)[number];

type Op =
  | ["fill", GlobalCompositeOperation, string, number]
  | ["self", GlobalCompositeOperation, number]
  | ["vignette", number]
  | ["grain", number];

const GREY = "rgb(128, 128, 128)";
/** A fully saturated colour through `saturation` raises every colour's saturation. */
const SAT = "rgb(255, 0, 0)";
const WHITE = "rgb(255, 255, 255)";

/** Fills that lift the blacks (`lighten` with a dark colour): the faded, filmic base. */
const lift = (v: number, a: number): Op => ["fill", "lighten", `rgb(${v}, ${v - 4}, ${v - 2})`, a];

export const FILTER_RECIPES = {
  none: { group: "portrait", ops: [] },
  // Portrait: kind to skin.
  fair: {
    group: "portrait",
    ops: [
      ["fill", "screen", WHITE, 0.12],
      ["fill", "soft-light", "rgb(255, 200, 210)", 0.25],
      ["fill", "saturation", GREY, 0.1],
    ],
  },
  rosy: {
    group: "portrait",
    ops: [
      ["fill", "soft-light", "rgb(255, 110, 150)", 0.3],
      ["fill", "screen", "rgb(255, 220, 230)", 0.06],
    ],
  },
  peach: {
    group: "portrait",
    ops: [
      ["fill", "soft-light", "rgb(255, 160, 120)", 0.3],
      ["fill", "screen", "rgb(255, 230, 210)", 0.07],
    ],
  },
  milk: {
    group: "portrait",
    ops: [
      ["fill", "saturation", GREY, 0.25],
      ["fill", "soft-light", "rgb(220, 180, 140)", 0.35],
      lift(40, 0.6),
    ],
  },
  honey: {
    group: "portrait",
    ops: [
      ["fill", "soft-light", "rgb(255, 190, 80)", 0.35],
      ["fill", "screen", "rgb(255, 235, 200)", 0.05],
    ],
  },
  porcelain: {
    group: "portrait",
    ops: [
      ["fill", "saturation", GREY, 0.2],
      ["fill", "soft-light", "rgb(200, 220, 255)", 0.25],
      ["fill", "screen", WHITE, 0.1],
    ],
  },
  warm: { group: "portrait", ops: [["fill", "soft-light", "rgb(255, 170, 90)", 0.32]] },
  cool: { group: "portrait", ops: [["fill", "soft-light", "rgb(90, 160, 255)", 0.32]] },
  pink: {
    group: "portrait",
    ops: [
      ["fill", "soft-light", "rgb(255, 120, 170)", 0.34],
      ["fill", "screen", "rgb(255, 225, 235)", 0.06],
    ],
  },
  soft: {
    group: "portrait",
    ops: [lift(36, 0.7), ["fill", "screen", WHITE, 0.08], ["fill", "saturation", GREY, 0.1]],
  },
  // Landscape: sky, green and light.
  vivid: { group: "landscape", ops: [["self", "overlay", 0.35]] },
  fresh: {
    group: "landscape",
    ops: [
      ["fill", "soft-light", "rgb(150, 255, 220)", 0.22],
      ["fill", "screen", "rgb(235, 255, 250)", 0.08],
    ],
  },
  sky: {
    group: "landscape",
    ops: [
      ["fill", "soft-light", "rgb(70, 150, 255)", 0.3],
      ["fill", "saturation", SAT, 0.12],
      ["self", "overlay", 0.15],
    ],
  },
  forest: {
    group: "landscape",
    ops: [
      ["fill", "soft-light", "rgb(80, 200, 110)", 0.28],
      ["self", "overlay", 0.15],
    ],
  },
  sunset: {
    group: "landscape",
    ops: [
      ["fill", "soft-light", "rgb(255, 110, 60)", 0.35],
      ["fill", "soft-light", "rgb(200, 60, 140)", 0.15],
      ["vignette", 0.35],
    ],
  },
  golden: {
    group: "landscape",
    ops: [
      ["fill", "soft-light", "rgb(255, 180, 60)", 0.4],
      ["fill", "screen", "rgb(255, 200, 120)", 0.08],
    ],
  },
  ocean: {
    group: "landscape",
    ops: [
      ["fill", "soft-light", "rgb(0, 170, 190)", 0.35],
      ["fill", "saturation", SAT, 0.1],
    ],
  },
  autumn: {
    group: "landscape",
    ops: [
      ["fill", "soft-light", "rgb(220, 120, 40)", 0.35],
      ["fill", "saturation", GREY, 0.1],
      ["self", "overlay", 0.12],
    ],
  },
  crisp: {
    group: "landscape",
    ops: [
      ["self", "overlay", 0.25],
      ["fill", "saturation", SAT, 0.1],
    ],
  },
  // Food: warm, rich, appetising.
  tasty: {
    group: "food",
    ops: [
      ["fill", "soft-light", "rgb(255, 150, 60)", 0.28],
      ["fill", "saturation", SAT, 0.18],
      ["self", "overlay", 0.15],
    ],
  },
  sweet: {
    group: "food",
    ops: [
      ["fill", "soft-light", "rgb(255, 150, 180)", 0.25],
      ["fill", "screen", "rgb(255, 240, 230)", 0.1],
    ],
  },
  cafe: {
    group: "food",
    ops: [
      ["fill", "saturation", GREY, 0.2],
      ["fill", "soft-light", "rgb(170, 110, 60)", 0.4],
      ["vignette", 0.25],
    ],
  },
  juicy: {
    group: "food",
    ops: [
      ["fill", "saturation", SAT, 0.25],
      ["self", "overlay", 0.2],
      ["fill", "screen", WHITE, 0.05],
    ],
  },
  // Vibe: moods and film looks.
  vintage: {
    group: "vibe",
    ops: [
      ["fill", "saturation", GREY, 0.45],
      ["fill", "color", "rgb(170, 120, 60)", 0.22],
      ["fill", "screen", "rgb(60, 40, 20)", 0.12],
    ],
  },
  moody: {
    group: "vibe",
    ops: [
      ["fill", "saturation", GREY, 0.3],
      ["fill", "soft-light", "rgb(20, 40, 70)", 0.4],
    ],
  },
  bw: {
    group: "vibe",
    ops: [
      ["fill", "saturation", GREY, 1],
      ["self", "overlay", 0.2],
    ],
  },
  film: {
    group: "vibe",
    ops: [
      lift(30, 0.8),
      ["fill", "saturation", GREY, 0.2],
      ["fill", "soft-light", "rgb(230, 190, 140)", 0.25],
      ["grain", 0.14],
    ],
  },
  retro: {
    group: "vibe",
    ops: [
      ["fill", "soft-light", "rgb(0, 140, 140)", 0.25],
      ["fill", "screen", "rgb(255, 150, 80)", 0.08],
      lift(30, 0.6),
      ["grain", 0.1],
    ],
  },
  noir: {
    group: "vibe",
    ops: [
      ["fill", "saturation", GREY, 1],
      ["self", "overlay", 0.5],
      ["vignette", 0.5],
    ],
  },
  sepia: {
    group: "vibe",
    ops: [
      ["fill", "saturation", GREY, 1],
      ["fill", "color", "rgb(160, 110, 60)", 0.55],
    ],
  },
  cinema: {
    group: "vibe",
    ops: [
      ["fill", "multiply", "rgb(200, 240, 240)", 0.5],
      ["fill", "screen", "rgb(255, 170, 90)", 0.1],
      ["self", "overlay", 0.15],
      ["vignette", 0.3],
    ],
  },
  dream: {
    group: "vibe",
    ops: [
      ["fill", "screen", "rgb(255, 210, 240)", 0.18],
      lift(60, 0.5),
      ["fill", "soft-light", "rgb(200, 170, 255)", 0.2],
    ],
  },
  neon: {
    group: "vibe",
    ops: [
      ["fill", "soft-light", "rgb(255, 0, 200)", 0.3],
      ["fill", "soft-light", "rgb(0, 220, 255)", 0.2],
      ["fill", "saturation", SAT, 0.2],
      ["vignette", 0.3],
    ],
  },
  lavender: {
    group: "vibe",
    ops: [
      ["fill", "soft-light", "rgb(170, 130, 255)", 0.35],
      ["fill", "screen", "rgb(240, 230, 255)", 0.06],
    ],
  },
  faded: { group: "vibe", ops: [lift(50, 0.8), ["fill", "saturation", GREY, 0.35]] },
  cyber: {
    group: "vibe",
    ops: [
      ["fill", "soft-light", "rgb(0, 255, 200)", 0.3],
      ["fill", "multiply", "rgb(200, 180, 255)", 0.3],
      ["self", "overlay", 0.2],
    ],
  },
  y2k: {
    group: "vibe",
    ops: [
      ["fill", "soft-light", "rgb(255, 120, 220)", 0.2],
      ["fill", "screen", "rgb(180, 240, 255)", 0.12],
      ["grain", 0.08],
    ],
  },
  night: {
    group: "vibe",
    ops: [
      ["fill", "multiply", "rgb(140, 160, 220)", 0.5],
      ["fill", "soft-light", "rgb(40, 60, 140)", 0.3],
      ["vignette", 0.4],
    ],
  },
} satisfies Record<string, { group: FilterGroup; ops: Op[] }>;

export type ColorFilter = keyof typeof FILTER_RECIPES;
export const COLOR_FILTERS = Object.keys(FILTER_RECIPES) as ColorFilter[];

export function filterGroup(kind: ColorFilter): FilterGroup {
  return FILTER_RECIPES[kind].group;
}

/** The filters of one group, "none" first so every row can switch the filter off. */
export function filtersOf(group: FilterGroup): ColorFilter[] {
  return ["none", ...COLOR_FILTERS.filter((k) => k !== "none" && filterGroup(k) === group)];
}

/** TikTok's default intensity; recipes are designed for it. */
export const DEFAULT_INTENSITY = 80;

let noise: CanvasPattern | null | undefined;
function grainPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (noise !== undefined) return noise;
  noise = null;
  if (typeof document === "undefined") return noise;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  if (!g) return noise;
  const img = g.createImageData(128, 128);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  noise = ctx.createPattern(c, "repeat");
  return noise;
}

const vignettes = new WeakMap<
  CanvasRenderingContext2D,
  { w: number; h: number; g: CanvasGradient }
>();
function vignette(ctx: CanvasRenderingContext2D, w: number, h: number): CanvasGradient {
  const v = vignettes.get(ctx);
  if (v && v.w === w && v.h === h) return v.g;
  const r = Math.hypot(w, h) / 2;
  const g = ctx.createRadialGradient(w / 2, h / 2, r * 0.45, w / 2, h / 2, r);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(0,0,0,1)");
  vignettes.set(ctx, { w, h, g });
  return g;
}

/**
 * Paints a colour filter over the frame already on `ctx`. `intensity` is TikTok's 0-100
 * slider (80 = the filter as designed).
 */
export function paintColor(
  ctx: CanvasRenderingContext2D,
  kind: ColorFilter,
  w: number,
  h: number,
  intensity = DEFAULT_INTENSITY,
) {
  const recipe = FILTER_RECIPES[kind];
  if (!recipe || !recipe.ops.length || intensity <= 0) return;
  const k = Math.min(100, intensity) / DEFAULT_INTENSITY;
  const c = ctx.canvas;
  for (const op of recipe.ops as Op[]) {
    switch (op[0]) {
      case "fill":
        ctx.globalAlpha = Math.min(1, op[3] * k);
        ctx.globalCompositeOperation = op[1];
        ctx.fillStyle = op[2];
        ctx.fillRect(0, 0, w, h);
        break;
      case "self":
        ctx.globalAlpha = Math.min(1, op[2] * k);
        ctx.globalCompositeOperation = op[1];
        ctx.drawImage(c, 0, 0, w, h);
        break;
      case "vignette":
        ctx.globalAlpha = Math.min(1, op[1] * k);
        ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = vignette(ctx, w, h);
        ctx.fillRect(0, 0, w, h);
        break;
      case "grain": {
        const p = grainPattern(ctx);
        if (!p) break;
        ctx.globalAlpha = Math.min(1, op[1] * k);
        ctx.globalCompositeOperation = "overlay";
        // A new offset each frame makes the grain move like film.
        const dx = Math.floor(Math.random() * 128);
        const dy = Math.floor(Math.random() * 128);
        ctx.translate(-dx, -dy);
        ctx.fillStyle = p;
        ctx.fillRect(0, 0, w + dx, h + dy);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        break;
      }
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}
