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

/** Layouts that put everyone in tiles near the top, with the chat below them. */
export function isTiledLayout(layout: StageLayout | undefined): boolean {
  return layout === "grid" || layout === "fixed" || layout === "spotlight";
}
