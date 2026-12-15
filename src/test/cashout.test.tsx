import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  cashoutAccess,
  cashoutIqd,
  cashoutMax,
  cashoutProblem,
  cashoutReason,
  cashoutUsd,
  packageDiscount,
  shortCoins,
  type CashoutState,
  type CoinPackage,
} from "@/lib/cashout";
import { pushMessage } from "@/lib/push-text";

vi.mock("@/lib/community.functions", () => ({ community: vi.fn() }));
vi.mock("@/components/user-shell", () => ({
  UserShell: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-router")>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));
import { community } from "@/lib/community.functions";
import { CashoutForm, CashoutPage } from "@/components/kt/cashout";

const mocked = vi.mocked(community) as unknown as ReturnType<typeof vi.fn>;

const settings = {
  enabled: true,
  iqd_per_million: 87000,
  usd_per_million: 60,
  min_coins: 250000,
  weekly_max_coins: 20000000,
  hold_days: 7,
};
const state = (
  over: Partial<CashoutState["numbers"]> = {},
  requests: CashoutState["requests"] = [],
) =>
  ({
    settings,
    numbers: {
      balance: 1_000_000,
      unlimited: false,
      cashable: 700_000,
      waiting: 300_000,
      next_ready_at: null,
      week_used: 0,
      week_left: 20_000_000,
      ...over,
    },
    verified: false,
    admin: false,
    contact: null,
    requests,
  }) satisfies CashoutState;

const pkgs: CoinPackage[] = [
  [10_000, 1500],
  [100_000, 15_000],
  [250_000, 37_000],
  [500_000, 73_000],
  [1_000_000, 145_000],
  [5_000_000, 700_000],
  [10_000_000, 1_350_000],
].map(([coins, price], i) => ({
  id: String(i),
  name: "",
  coins: coins!,
  price: price!,
  currency: "IQD",
}));

describe("cash out numbers", () => {
  it("pays like the server: whole dinars and cents, rounded down", () => {
    expect(cashoutIqd(500_000, settings)).toBe(43_500);
    expect(cashoutIqd(250_000, settings)).toBe(21_750);
    expect(cashoutIqd(333_333, settings)).toBe(28_999);
    expect(cashoutUsd(250_000, settings)).toBe(15);
    expect(cashoutUsd(1_000_000, settings)).toBe(60);
    expect(cashoutUsd(333_333, settings)).toBe(19.99);
  });

  it("only allows what is ready, above the minimum and inside the week", () => {
    expect(cashoutProblem(500_000, state())).toBeNull();
    expect(cashoutProblem(100_000, state())).toBe("Below the minimum");
    expect(cashoutProblem(800_000, state())).toBe("Not enough gift coins");
    expect(cashoutProblem(500_000, state({ week_left: 400_000 }))).toBe("Weekly limit reached");
    expect(cashoutProblem(500_000, state({ unlimited: true }))).toBe("Wallet unavailable");
    const waiting = state({}, [
      {
        id: "r",
        coins: 1,
        iqd: 0,
        usd: 0,
        method: "cash",
        status: "pending",
        created_at: "",
        decided_at: null,
        note: "",
      },
    ]);
    expect(cashoutProblem(500_000, waiting)).toBe("A request is already waiting");
    expect(cashoutMax(state({ week_left: 400_000 }))).toBe(400_000);
  });

  it("shows package discounts that are never overstated", () => {
    expect(pkgs.map((p) => packageDiscount(p, pkgs))).toEqual([0, 0, 1, 2, 3, 6, 10]);
    expect(shortCoins(250_000)).toBe("250K");
    expect(shortCoins(1_000_000)).toBe("1M");
    expect(shortCoins(1_500_000)).toBe("1.5M");
  });

  it("the buy-back price is below every sale price, so coins cannot be farmed", () => {
    const buyBack = settings.iqd_per_million / 1_000_000;
    for (const p of pkgs) expect(p.price / p.coins).toBeGreaterThan(buyBack);
  });

  it("keeps only known server reasons", () => {
    expect(cashoutReason("ERROR: Not enough gift coins", "x")).toBe("Not enough gift coins");
    expect(cashoutReason("relation does not exist", "x")).toBe("x");
  });

  it("pushes cash-out notices in the device language", () => {
    const row = {
      id: "n",
      title: "",
      body: "26,100 IQD · 300,000 coins",
      actor_id: null,
      actor_name: null,
    };
    expect(pushMessage({ ...row, kind: "cashout_paid" }, "en")?.url).toBe("/wallet/cashout");
    expect(pushMessage({ ...row, kind: "cashout_paid" }, "ckb")?.title).toBe("پارەی کۆینەکانت درا");
    expect(
      pushMessage({ ...row, kind: "cashout_request", actor_name: "Aram" }, "en"),
    ).toMatchObject({
      body: "Aram asked to cash out coins",
      url: "/admin/cashouts",
    });
  });
});

describe("coming soon while testing with free coins", () => {
  it("only admins see the pages while cash out is closed", () => {
    const closed = { ...state(), settings: { ...settings, enabled: false } };
    expect(cashoutAccess(undefined)).toBe("loading");
    expect(cashoutAccess(state())).toBe("open");
    expect(cashoutAccess(closed)).toBe("soon");
    expect(cashoutAccess({ ...closed, admin: true })).toBe("preview");
  });

  it("shows Coming soon instead of the form to people", async () => {
    mocked.mockReset();
    mocked.mockResolvedValue({
      cashout: { ...state(), settings: { ...settings, enabled: false } },
    });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <CashoutPage />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("Coming soon")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Send request" })).toBeNull();
  });
});

describe("cash out form", () => {
  it("sends one request with the chosen amount and details", async () => {
    const after = state({ balance: 500_000, cashable: 200_000 }, [
      {
        id: "r1",
        coins: 500_000,
        iqd: 43_500,
        usd: 30,
        method: "cash",
        status: "pending",
        created_at: "2026-12-15T10:00:00Z",
        decided_at: null,
        note: "",
      },
    ]);
    mocked.mockReset();
    mocked.mockResolvedValue({ cashout: after });
    const onChange = vi.fn();
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <CashoutForm st={state()} onChange={onChange} />
      </QueryClientProvider>,
    );
    const send = screen.getByRole("button", { name: "Send request" });
    expect(send).toHaveProperty("disabled", true);
    fireEvent.click(screen.getByRole("button", { name: "500K" }));
    expect(screen.getByText("43,500")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Full name (as on your ID)"), {
      target: { value: "Aram Kurdi" },
    });
    fireEvent.change(screen.getByLabelText("Phone number"), { target: { value: "0750 123 4567" } });
    expect(send).toHaveProperty("disabled", false);
    fireEvent.click(send);
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(after));
    const call = mocked.mock.calls[0]![0] as { data: Record<string, unknown> };
    expect(call.data).toMatchObject({
      op: "cashout_request",
      coins: 500_000,
      full_name: "Aram Kurdi",
      phone: "0750 123 4567",
    });
    expect(String(call.data["key"])).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("lists requests and lets a waiting one be cancelled", async () => {
    const pending = state({}, [
      {
        id: "11111111-1111-4111-8111-111111111111",
        coins: 250_000,
        iqd: 21_750,
        usd: 15,
        method: "cash",
        status: "pending",
        created_at: "2026-12-15T10:00:00Z",
        decided_at: null,
        note: "",
      },
      {
        id: "r0",
        coins: 1_000_000,
        iqd: 87_000,
        usd: 60,
        method: "cash",
        status: "paid",
        created_at: "2026-12-10T10:00:00Z",
        decided_at: null,
        note: "",
      },
    ]);
    mocked.mockReset();
    mocked.mockResolvedValue({ cashout: state() });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <CashoutForm st={pending} onChange={() => {}} />
      </QueryClientProvider>,
    );
    expect(screen.queryByRole("button", { name: "Send request" })).toBeNull();
    expect(screen.getByText("Waiting")).toBeTruthy();
    expect(screen.getByText("Paid")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() =>
      expect(mocked).toHaveBeenCalledWith({
        data: { op: "cashout_cancel", id: "11111111-1111-4111-8111-111111111111" },
      }),
    );
  });
});
