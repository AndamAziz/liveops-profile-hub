import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.fn();
vi.mock("@/lib/community-queries", async (orig) => ({
  ...(await orig<typeof import("@/lib/community-queries")>()),
  authenticatedApi: (...args: unknown[]) => api(...args),
}));
vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-router")>()),
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));

import { GiftPanel } from "@/components/community-room";

const gifts = [
  {
    id: "g1",
    name: "Rose",
    coin_cost: 1,
    art_key: "rose",
    rarity: "common",
    animation_type: "small",
  },
  {
    id: "g2",
    name: "Big Lion",
    coin_cost: 29999,
    art_key: "big_lion",
    rarity: "legendary",
    animation_type: "fullscreen",
  },
];

function setup(balance: number) {
  let release: (() => void) | undefined;
  api.mockImplementation((path: string) => {
    if (path === "gifts") return Promise.resolve({ gifts });
    if (path === "wallet") return Promise.resolve({ wallet: { balance, unlimited: false } });
    // The send stays pending, as on a slow network, until the test releases it.
    return new Promise<void>((r) => (release = () => r()));
  });
  const onTap = vi.fn();
  const onSent = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <GiftPanel roomId="r1" host="h1" hostName="Host" hosts={[]} onSent={onSent} onTap={onTap} />
    </QueryClientProvider>,
  );
  return { onTap, onSent, release: () => release?.() };
}

describe("Gift panel: one tap sends", () => {
  beforeEach(() => {
    api.mockReset();
  });

  it("shows and sends the gift on the first tap, without waiting for the server", async () => {
    const { onTap, onSent, release } = setup(100);
    fireEvent.click(await screen.findByRole("button", { name: /Rose/ }));
    expect(onTap).toHaveBeenCalledWith({ name: "Rose", art: "rose", type: "small", quantity: 1 });
    const sends = api.mock.calls.filter(([p]) => p === "gifts/send");
    expect(sends).toHaveLength(1);
    expect(sends[0]?.[1]).toMatchObject({
      giftId: "g1",
      roomId: "r1",
      recipientId: "h1",
      quantity: 1,
    });
    expect(onSent).not.toHaveBeenCalled();
    release();
    await waitFor(() => expect(onSent).toHaveBeenCalled());
  });

  it("sends every fast tap at once, each with its own idempotency key", async () => {
    const { onTap } = setup(100);
    const rose = await screen.findByRole("button", { name: /Rose/ });
    await waitFor(() => expect(api).toHaveBeenCalledWith("wallet"));
    fireEvent.click(rose);
    fireEvent.click(rose);
    fireEvent.click(rose);
    expect(onTap).toHaveBeenCalledTimes(3);
    const keys = api.mock.calls
      .filter(([p]) => p === "gifts/send")
      .map(([, b]) => (b as { idempotencyKey: string }).idempotencyKey);
    expect(new Set(keys).size).toBe(3);
  });

  it("refuses a gift the balance cannot cover, without sending it", async () => {
    const { onTap } = setup(100);
    await screen.findByText("100");
    fireEvent.click(screen.getByRole("button", { name: /Big Lion/ }));
    expect(onTap).not.toHaveBeenCalled();
    expect(api.mock.calls.some(([p]) => p === "gifts/send")).toBe(false);
    expect(await screen.findByRole("alert")).toHaveTextContent(/Not enough coins/);
  });
});
