import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/community-queries", () => ({
  authenticatedApi: vi.fn(async () => ({ verified: [], hiddenLevels: [], founders: ["f1"] })),
}));

import { COIN_RESET_AT, coinResetDay, coinResetDaysLeft } from "@/lib/coin-reset";
import { pushMessage } from "@/lib/push-text";
import { FounderBadge } from "@/components/kt/verified";
import { CoinResetNotice } from "@/components/kt/coin-reset-notice";

const wrap = (ui: React.ReactNode) =>
  render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

describe("end of the free test coins", () => {
  it("falls on 23 December, Baghdad time, matching the database job", () => {
    expect(new Date(COIN_RESET_AT).toISOString()).toBe("2026-12-22T21:00:00.000Z");
    expect(coinResetDay("ckb")).toBe("23ی کانوونی یەکەم");
    expect(coinResetDay("en")).toBe("23 December");
  });
  it("counts the days left and stops at the reset", () => {
    expect(coinResetDaysLeft(Date.parse("2026-12-16T18:00:00Z"))).toBe(7);
    expect(coinResetDaysLeft(COIN_RESET_AT - 1000)).toBe(1);
    expect(coinResetDaysLeft(COIN_RESET_AT)).toBe(0);
  });
  it("shows the wallet notice only before the reset", () => {
    const before = render(<CoinResetNotice now={Date.parse("2026-12-20T10:00:00Z")} />);
    expect(before.container.querySelector(".kt-reset-note")?.textContent).toContain("10,000");
    before.unmount();
    const after = render(<CoinResetNotice now={COIN_RESET_AT + 1} />);
    expect(after.container.querySelector(".kt-reset-note")).toBeNull();
  });
  it("gives the Founder badge only to founders", async () => {
    wrap(
      <>
        <FounderBadge id="f1" />
        <FounderBadge id="late" />
      </>,
    );
    await waitFor(() => expect(screen.getAllByText("Founder")).toHaveLength(1));
  });
  it("sends the reset pushes in the device language and opens the wallet", () => {
    const row = { id: "n1", title: "x", actor_id: null, actor_name: null };
    const soon = pushMessage({ ...row, kind: "coin_reset_soon", body: "" }, "ckb")!;
    expect(soon.title).toContain("کانوونی یەکەم");
    expect(soon.url).toBe("/wallet");
    const tonight = pushMessage({ ...row, kind: "coin_reset_soon", body: "last_day" }, "ckb")!;
    expect(tonight.title).toContain("ئەمشەو");
    expect(pushMessage({ ...row, kind: "coin_reset_soon", body: "last_day" }, "en")!.title).toBe(
      "Test coins end tonight at 12 (Erbil time)",
    );
    const done = pushMessage(
      { ...row, kind: "coin_reset_done", body: "+10,000 coins · balance 10,000" },
      "en",
    )!;
    expect(done.body).toBe("+10,000 coins · balance 10,000");
    expect(done.url).toBe("/wallet");
    // Everyone but the founders ends at 0 coins (founders-only reset, 19 Dec 2026).
    expect(soon.body).toContain("دامەزرێنەران");
    const cleared = pushMessage({ ...row, kind: "coin_reset_done", body: "cleared" }, "en")!;
    expect(cleared.title).toBe("The test period ended: test coins were removed");
    expect(cleared.body).toBe("");
  });
});
