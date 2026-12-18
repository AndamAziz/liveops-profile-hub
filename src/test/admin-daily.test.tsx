import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DailyPanel, dailySchema, short } from "@/components/admin-daily";

const day = (d: string, n: number) => ({
  day: d,
  active: 30 + n,
  new: 9,
  lives: 29,
  hosts: 10,
  gifts: 5552,
  coins: 11086018241,
  fee: 3325802882,
  views: 132,
});
// Shaped like the database's answer (admin_daily_report), percentages may be null.
const raw = {
  today: { ...day("2026-12-17", 2), day: undefined },
  yesterday: {
    active: 41,
    new: 11,
    lives: 33,
    hosts: 13,
    gifts: 6831,
    coins: 2672315732,
    fee: 801690321,
    views: 444,
  },
  week: {
    active: 103,
    new: 102,
    lives: 330,
    hosts: 40,
    no_viewers_pct: 28,
    median_minutes: 6.1,
    gifts: 24555,
    coins: 24056997180,
    fee: 6664051689,
    resold: 22668733,
    buyers: 3,
    videos: 26,
    views: 1570,
    watch_pct: 14,
    completed_pct: null,
  },
  month_active: 107,
  return: { joined: 88, back: 33 },
  push: { devices: 9, people: 5 },
  days: [day("2026-12-17", 2), day("2026-12-16", 11)],
};

const card = (label: string) => {
  const el = document.querySelector(`[data-daily="${label}"]`);
  if (!el) throw new Error(`no card ${label}`);
  return el as HTMLElement;
};

describe("owner's daily numbers", () => {
  it("reads the database answer", () => {
    const parsed = dailySchema.parse(raw);
    expect(parsed.week.completed_pct).toBeNull();
    expect(parsed.days).toHaveLength(2);
  });

  it("writes big coin numbers short so they fit a phone", () => {
    expect(short(11086018241)).toBe("11.1B");
    expect(short(22668733)).toBe("22.7M");
    expect(short(5552)).toBe("5,552");
  });

  it("shows today next to yesterday, the last 7 days and a table of days", () => {
    render(<DailyPanel daily={dailySchema.parse(raw)} />);
    expect(screen.getByRole("heading", { name: "Daily numbers" })).toBeTruthy();
    const active = card("Active people");
    expect(active.textContent).toContain("32");
    expect(active.textContent).toContain("Yesterday: 41");
    expect(card("Gift coins").querySelector("strong")?.getAttribute("title")).toBe(
      "11,086,018,241",
    );
    expect(card("Came back the next day").textContent).toContain("38%");
    expect(card("Came back the next day").textContent).toContain("33 / 88");
    expect(card("LIVEs nobody watched").textContent).toContain("28%");
    expect(card("Typical LIVE length").textContent).toContain("6.1 min");
    expect(card("Watched to the end").textContent).toContain("—");
    expect(card("Notifications on").textContent).toContain("5 people");
    const rows = within(screen.getByRole("table")).getAllByRole("row");
    expect(rows).toHaveLength(3);
    expect(rows[2]?.textContent).toContain("2026-12-16");
    expect(rows[2]?.textContent).toContain("11,086,018,241");
  });
});
