import { describe, expect, it } from "vitest";
import { fitLine } from "@/components/kt/fit-text";

/** A fake line whose content width follows --fit, and is narrower once stacked. */
function line(box: number, content: number, stacked: number) {
  const el = document.createElement("span");
  Object.defineProperty(el, "clientWidth", { get: () => box });
  Object.defineProperty(el, "scrollWidth", {
    get: () => {
      const fit = parseFloat(el.style.getPropertyValue("--fit") || "1");
      const w = el.classList.contains("is-stack") ? stacked : content;
      return Math.max(box, Math.ceil(w * fit));
    },
  });
  return el;
}

describe("fitLine (gift banner text)", () => {
  it("leaves text that fits at full size", () => {
    const el = line(200, 150, 100);
    fitLine(el);
    expect(el.style.getPropertyValue("--fit")).toBe("1");
    expect(el.className).toBe("");
  });

  it("shrinks name and gift together when a little too wide", () => {
    const el = line(200, 240, 160);
    fitLine(el);
    expect(Number(el.style.getPropertyValue("--fit"))).toBeLessThan(1);
    expect(el.scrollWidth).toBeLessThanOrEqual(200);
    expect(el.classList.contains("is-stack")).toBe(false);
  });

  it("stacks in two lines when one line would get too small", () => {
    const el = line(180, 400, 170);
    fitLine(el);
    expect(el.classList.contains("is-stack")).toBe(true);
    expect(el.scrollWidth).toBeLessThanOrEqual(180);
  });

  it("wraps only when even two small lines are too wide", () => {
    const el = line(150, 900, 600);
    fitLine(el);
    expect(el.classList.contains("is-wrap")).toBe(true);
  });
});
