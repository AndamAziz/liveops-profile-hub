import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { pageAt, tagPages } from "@/lib/trending-tags";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <a className={className}>{children}</a>
  ),
}));

import { TrendingTags } from "@/components/kt/trending-tags";

const tags = Array.from({ length: 12 }, (_, i) => ({
  tag: `tag${i + 1}`,
  videos: 20 - i,
  views: 1000 - i * 50,
}));

describe("trending hashtags", () => {
  it("splits into pages of five", () => {
    expect(tagPages(tags).map((p) => p.length)).toEqual([5, 5, 2]);
    expect(tagPages([])).toEqual([]);
  });

  it("reads the page from the scroll position, also in RTL", () => {
    expect(pageAt(0, 300, 3)).toBe(0);
    expect(pageAt(310, 300, 3)).toBe(1);
    expect(pageAt(-610, 300, 3)).toBe(2);
    expect(pageAt(5000, 300, 3)).toBe(2);
    expect(pageAt(100, 0, 3)).toBe(0);
  });

  it("ranks every tag, marks the top three hot and keeps one page dot each", () => {
    Object.defineProperty(HTMLElement.prototype, "scrollWidth", {
      configurable: true,
      get: () => 1000,
    });
    Object.defineProperty(HTMLElement.prototype, "clientWidth", {
      configurable: true,
      get: () => 360,
    });
    const { container } = render(<TrendingTags tags={tags} />);
    expect(container.querySelector(".kt-trend-track.is-more")).toBeTruthy();
    const rows = container.querySelectorAll(".kt-trend-row");
    expect(rows).toHaveLength(12);
    expect(container.querySelectorAll(".kt-trend-row.is-hot")).toHaveLength(3);
    expect(rows[11]?.querySelector(".kt-trend-rank")?.textContent).toBe("12");
    expect(container.querySelectorAll(".kt-trend-page")).toHaveLength(3);
    expect(container.querySelectorAll(".kt-trend-dots button")).toHaveLength(3);
    expect(container.querySelector(".kt-trend-count")?.textContent).toBe("12");
  });

  it("shows suggested tags without numbers before any are trending", () => {
    const { container } = render(<TrendingTags tags={[]} />);
    expect(container.querySelectorAll(".kt-trend-row")).toHaveLength(8);
    expect(container.querySelectorAll(".kt-trend-hot")).toHaveLength(0);
    expect(container.querySelector(".kt-trend-count")).toBeNull();
  });
});
