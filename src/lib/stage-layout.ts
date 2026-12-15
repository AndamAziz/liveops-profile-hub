/** How the LIVE stage arranges the host and the mic guests (live_rooms.stage_layout). */
export const STAGE_LAYOUTS = ["full", "panel", "fixed", "grid", "spotlight", "roundtable"] as const;
export type StageLayout = (typeof STAGE_LAYOUTS)[number];

/** Short names shown under each picture in the host's layout picker. */
export const STAGE_LAYOUT_LABELS: Record<StageLayout, string> = {
  full: "Full screen",
  panel: "Panel",
  fixed: "Grid",
  grid: "Side by side",
  spotlight: "Spotlight",
  roundtable: "Roundtable",
};

/**
 * What the stage actually shows. "Full screen" is automatic, TikTok style: the host alone fills
 * the LIVE, and as soon as someone is on the mic everyone gets an equal tall tile ("duo": host
 * and guest side by side, then 2+1, 2×2, 3×2, 3×3…); when the last guest leaves it is full
 * screen again. A shared screen (gaming) keeps full screen.
 */
export type StageView = StageLayout | "duo";
export function stageView(
  layout: StageLayout | undefined,
  guests: number,
  screen = false,
): StageView {
  const l = layout ?? "panel";
  return l === "full" && guests > 0 && !screen ? "duo" : l;
}

/** Layouts that put everyone in tiles near the top, with the chat below them. */
export function isTiledLayout(layout: StageView | undefined): boolean {
  return layout === "grid" || layout === "fixed" || layout === "spotlight" || layout === "duo";
}

/**
 * The "duo" tiles for a number of people on the stage (host included): columns, the grid's
 * height in column widths (so it fits the stage), and each tile's shape.
 */
export function duoShape(people: number): { cols: number; rows: number; aspect: string } {
  if (people <= 2) return { cols: 2, rows: 16 / 9, aspect: "9 / 16" };
  if (people === 3) return { cols: 2, rows: 16 / 9, aspect: "9 / 16" };
  if (people === 4) return { cols: 2, rows: 8 / 3, aspect: "3 / 4" };
  if (people <= 6) return { cols: 3, rows: 8 / 3, aspect: "3 / 4" };
  if (people <= 9) return { cols: 3, rows: 3, aspect: "1 / 1" };
  return { cols: 3, rows: 4, aspect: "1 / 1" };
}
