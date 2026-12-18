import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/kt/verified", () => ({ useHiddenLevels: () => new Set<string>() }));

// One shared observer marks badges on screen; this fake lets the test move them in and out.
const watched = new Set<Element>();
let report: IntersectionObserverCallback = () => {};
class FakeObserver {
  constructor(cb: IntersectionObserverCallback) {
    report = cb;
  }
  observe(el: Element) {
    watched.add(el);
  }
  unobserve(el: Element) {
    watched.delete(el);
  }
  disconnect() {}
}
globalThis.IntersectionObserver = FakeObserver as unknown as typeof IntersectionObserver;

import { LevelBadge, LevelGem } from "@/components/level-badge";
import { badgeColors, badgeShape, levelColors } from "@/lib/levels";

const badge = (level: number) => {
  const { container, unmount } = render(<LevelBadge level={level} />);
  return { el: container.querySelector<HTMLElement>(".level-badge")!, unmount };
};

describe("level badges v2", () => {
  it("changes the gem every ten levels and the colour every five", () => {
    expect([1, 10, 11, 20, 21, 30, 31, 40, 41, 50, 51, 60, 61, 69, 70, 99].map(badgeShape)).toEqual(
      [
        "tri",
        "tri",
        "rho",
        "rho",
        "kite",
        "kite",
        "bri",
        "bri",
        "hex",
        "hex",
        "star",
        "star",
        "wing",
        "wing",
        "crown",
        "crown",
      ],
    );
    expect(badge(3).el.className).toBe("level-badge nb g-tri k1 d3");
    expect(badge(14).el.className).toBe("level-badge nb g-rho k3 d4");
    expect(badge(38).el.className).toBe("level-badge nb g-bri k8 d3");
    expect(badge(40).el.className).toBe("level-badge nb g-bri k9 d0");
    expect(badge(50).el.className).toBe("level-badge nb g-hex k10 d0");
    expect(badge(57).el.className).toBe("level-badge nb g-star m57 d2");
    expect(badge(75).el.className).toBe("level-badge nb g-crown m70 d0");
  });

  it("paints each badge in its own colours, with a dark number on the light ones", () => {
    const { el } = badge(64);
    const c = badgeColors(64);
    expect(el.style.getPropertyValue("--a")).toBe(c.a);
    expect(el.style.getPropertyValue("--c")).toBe(c.c);
    expect(el.style.color).toBe("rgb(32, 35, 46)");
    expect(badge(52).el.style.color).toBe("");
    // Levels 1–49 share a colour per five levels; 51–69 each have their own.
    expect(badgeColors(6)).toBe(badgeColors(10));
    expect(badgeColors(6)).not.toBe(badgeColors(11));
    expect(badgeColors(41)).toBe(badgeColors(49));
    expect(new Set([51, 52, 53, 60, 61, 69].map((l) => badgeColors(l).b)).size).toBe(6);
    expect(badgeColors(Number.NaN)).toBe(badgeColors(1));
  });

  it("gives only the right levels their extra parts", () => {
    const parts = (level: number) => {
      const { el } = badge(level);
      return {
        sparks: el.querySelectorAll(".nb-p").length,
        stars: el.querySelectorAll(".nb-st").length,
        wings: el.querySelectorAll(".nb-wl, .nb-wr").length,
        rays: el.querySelectorAll(".nb-ray").length,
        orbit: el.querySelectorAll(".nb-orb").length,
        ring: el.querySelectorAll(".nb-ring").length,
        flow: el.querySelectorAll(".nb-rb").length,
      };
    };
    const none = { sparks: 0, stars: 0, wings: 0, rays: 0, orbit: 0, ring: 0, flow: 0 };
    expect(parts(5)).toEqual(none);
    expect(parts(37)).toEqual({ ...none, sparks: 3 });
    expect(parts(45)).toEqual({ ...none, orbit: 1 });
    expect(parts(50)).toEqual({ ...none, orbit: 1, ring: 1 });
    expect(parts(55)).toEqual({ ...none, sparks: 2, rays: 1, ring: 1 });
    expect(parts(62)).toEqual({ ...none, sparks: 3, wings: 2, ring: 1 });
    expect(parts(63)).toEqual({ ...none, sparks: 3, stars: 3, wings: 2, ring: 1 });
    expect(parts(69)).toEqual({ ...none, sparks: 3, stars: 3, wings: 2, ring: 1, flow: 1 });
    expect(parts(70)).toEqual({ ...none, sparks: 3, ring: 1, flow: 1 });
  });

  it("keeps the number, the level guide hook and the old names for screen readers", () => {
    const { el } = badge(61);
    expect(el.textContent).toBe("61");
    expect(el.getAttribute("data-level")).toBe("61");
    expect(el.getAttribute("aria-label")).toBe("supreme level 61");
    expect(badge(55).el.getAttribute("aria-label")).toBe("mythic level 55");
    expect(badge(72).el.getAttribute("aria-label")).toBe("legend level 72");
  });

  it("moves only while it is on screen", () => {
    const { el, unmount } = badge(66);
    expect(watched.has(el)).toBe(true);
    expect(el.hasAttribute("data-on")).toBe(false);
    const entry = (isIntersecting: boolean) =>
      ({ target: el, isIntersecting }) as unknown as IntersectionObserverEntry;
    report([entry(true)], {} as IntersectionObserver);
    expect(el.hasAttribute("data-on")).toBe(true);
    report([entry(false)], {} as IntersectionObserver);
    expect(el.hasAttribute("data-on")).toBe(false);
    unmount();
    expect(watched.has(el)).toBe(false);
  });

  it("fills bars and level cards in the level's colours, gold at 50 and for the owner", () => {
    expect(levelColors(12)).toEqual([badgeColors(12).b, badgeColors(12).a]);
    expect(levelColors(66)).toEqual([badgeColors(66).b, badgeColors(66).a]);
    expect(levelColors(50)).toEqual(["#e7b53a", "#ffd24a"]);
    expect(levelColors(80)).toEqual(["#e7b53a", "#ffd24a"]);
  });

  it("draws the big gem in the same shape, with wings from 61", () => {
    const star = render(<LevelGem level={55} size={38} />).container.querySelector("svg")!;
    expect(star.getAttribute("class")).toBe("kt-level-gem g-star");
    expect(star.getAttribute("width")).toBe("38");
    const wing = render(<LevelGem level={65} size={32} />).container.querySelector("svg")!;
    expect(wing.querySelectorAll(".kt-lg-wing")).toHaveLength(2);
    expect(wing.getAttribute("width")).toBe("46");
  });
});
