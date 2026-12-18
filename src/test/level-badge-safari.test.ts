import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// Safari (WebKit) measures a level badge before it uses the gem box's percentage height, so the
// gem's SVG counted at its default 300px and every badge became a 300px bar above the name, which
// also pushed the LIVE chat sideways (owner's iPhone video, Dec 2026). The gem is now drawn out of
// flow over a box with its own minimum width, and the chat never scrolls sideways.
const css = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8").replace(/\s+/g, " ");

describe("level badges in Safari", () => {
  it("draws the gem out of flow over a box with its own minimum width", () => {
    expect(css).toContain(".level-badge.nb .nb-g { min-width: 1.15em; }");
    expect(css).toContain(".level-badge.nb .nb-g > .nb-gi { position: absolute; inset: 0; }");
  });

  it("keeps that minimum under the gem's real size in every badge size, so Chrome is unchanged", () => {
    // The gem box is 76% of the pill's height; 1.15em must never be wider than that.
    const rules = [...css.matchAll(/([^{}]*\.level-badge[^{},]*)\{([^}]*)\}/g)];
    const sized = rules
      .map(([, sel = "", body = ""]) => ({
        sel: sel.trim(),
        h: /(?:^|;)\s*height:\s*([\d.]+)px/.exec(body)?.[1],
        f: /font-size:\s*([\d.]+)px/.exec(body)?.[1],
      }))
      .filter((r) => r.h && r.f);
    expect(sized.length).toBeGreaterThan(15);
    for (const r of sized)
      expect((0.76 * Number(r.h)) / Number(r.f), r.sel).toBeGreaterThanOrEqual(1.15);
  });

  it("never lets the LIVE chat scroll sideways", () => {
    expect(css).toContain(".kt-room-chat { overflow-x: hidden; }");
  });
});
