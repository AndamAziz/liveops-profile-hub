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
  useNavigate: () => () => Promise.resolve(),
}));

import { COMBO_MS, GiftPanel } from "@/components/community-room";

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

describe("Gift panel: TikTok-style select, Send, Combo", () => {
  beforeEach(() => {
    api.mockReset();
  });

  it("selects a gift on the first tap without sending it", async () => {
    const { onTap } = setup(100);
    fireEvent.click(await screen.findByRole("button", { name: "Rose" }));
    expect(onTap).not.toHaveBeenCalled();
    expect(api.mock.calls.some(([p]) => p === "gifts/send")).toBe(false);
    expect(screen.getByRole("button", { name: "Send Rose" })).toBeInTheDocument();
  });

  it("sends at once on Send, without waiting for the server", async () => {
    const { onTap, onSent, release } = setup(100);
    fireEvent.click(await screen.findByRole("button", { name: "Rose" }));
    fireEvent.click(screen.getByRole("button", { name: "Send Rose" }));
    expect(onTap).toHaveBeenCalledWith({
      name: "Rose",
      art: "rose",
      type: "small",
      quantity: 1,
      coins: 1,
      recipient: "h1",
    });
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

  it("turns Send into a Combo button that sends one more per tap", async () => {
    const { onTap } = setup(100);
    await waitFor(() => expect(api).toHaveBeenCalledWith("wallet"));
    fireEvent.click(await screen.findByRole("button", { name: "Rose" }));
    fireEvent.click(screen.getByRole("button", { name: "Send Rose" }));
    fireEvent.click(screen.getByRole("button", { name: /Combo Rose ×1/ }));
    fireEvent.click(screen.getByRole("button", { name: /Combo Rose ×2/ }));
    expect(screen.getByRole("button", { name: /Combo Rose ×3/ })).toBeInTheDocument();
    expect(onTap).toHaveBeenCalledTimes(3);
    const keys = api.mock.calls
      .filter(([p]) => p === "gifts/send")
      .map(([, b]) => (b as { idempotencyKey: string }).idempotencyKey);
    expect(new Set(keys).size).toBe(3);
  });

  it("closes the drawer when the combo ring runs out", async () => {
    const onClose = vi.fn();
    api.mockImplementation((path: string) =>
      path === "gifts"
        ? Promise.resolve({ gifts })
        : path === "wallet"
          ? Promise.resolve({ wallet: { balance: 100, unlimited: false } })
          : Promise.resolve({}),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <GiftPanel
          roomId="r1"
          host="h1"
          hostName="Host"
          hosts={[]}
          onSent={() => {}}
          onClose={onClose}
        />
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Rose" }));
    fireEvent.click(screen.getByRole("button", { name: "Send Rose" }));
    expect(onClose).not.toHaveBeenCalled();
    await waitFor(() => expect(onClose).toHaveBeenCalled(), { timeout: COMBO_MS + 1500 });
  });

  it("hands a cheap gift's combo to the LIVE so the drawer can close at once", async () => {
    api.mockImplementation((path: string) =>
      path === "gifts"
        ? Promise.resolve({ gifts })
        : path === "wallet"
          ? Promise.resolve({ wallet: { balance: 100, unlimited: false } })
          : new Promise(() => {}),
    );
    const onCombo = vi.fn();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <GiftPanel
          roomId="r1"
          host="h1"
          hostName="Host"
          hosts={[]}
          onSent={() => {}}
          onCombo={onCombo}
        />
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Rose" }));
    fireEvent.click(screen.getByRole("button", { name: "Send Rose" }));
    expect(onCombo).toHaveBeenCalledWith(
      expect.objectContaining({ quantity: 1, recipient: "h1", roomId: "r1", count: 1 }),
    );
    expect(onCombo.mock.calls[0]?.[0].gift).toMatchObject({ id: "g1", art_key: "rose" });
    // The drawer keeps no Combo button of its own.
    expect(screen.queryByRole("button", { name: /Combo Rose/ })).toBeNull();
    expect(api.mock.calls.filter(([p]) => p === "gifts/send")).toHaveLength(1);
  });

  it("refuses a gift the balance cannot cover and offers Recharge", async () => {
    const { onTap } = setup(100);
    await screen.findByText("100");
    fireEvent.click(screen.getByRole("button", { name: "Big Lion" }));
    fireEvent.click(screen.getByRole("button", { name: "Send Big Lion" }));
    expect(onTap).not.toHaveBeenCalled();
    expect(api.mock.calls.some(([p]) => p === "gifts/send")).toBe(false);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/Not enough coins/);
    expect(alert).toHaveTextContent(/Recharge/);
  });

  it("sends to the host by default; ⇄ picks someone on the stage instead", async () => {
    api.mockImplementation((path: string) => {
      if (path === "gifts") return Promise.resolve({ gifts });
      if (path === "wallet") return Promise.resolve({ wallet: { balance: 100, unlimited: false } });
      return new Promise(() => {});
    });
    const hosts = [
      { user_id: "h1", room_id: "r1", name: "Host", avatar: null, coins: 40 },
      { user_id: "u2", room_id: "r1", name: "Shara", avatar: null, coins: 1200 },
    ];
    render(
      <QueryClientProvider client={new QueryClient()}>
        <GiftPanel roomId="r1" host="h1" hostName="Host" hosts={hosts} onSent={() => {}} />
      </QueryClientProvider>,
    );
    const chip = screen.getByRole("button", { name: "Send to Host" });
    fireEvent.click(chip);
    const shara = screen.getByRole("radio", { name: /Shara/ });
    expect(shara).toHaveTextContent("1.2K");
    fireEvent.click(shara);
    expect(screen.queryByRole("radiogroup", { name: "Send to" })).toBeNull();
    expect(screen.getByRole("button", { name: "Send to Shara" })).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "Rose" }));
    fireEvent.click(screen.getByRole("button", { name: "Send Rose" }));
    const sends = api.mock.calls.filter(([p]) => p === "gifts/send");
    expect(sends[0]?.[1]).toMatchObject({ recipientId: "u2" });
  });

  it("has one Send on the chosen gift (no second bar) and keeps the ×1/×10/×99 choices", async () => {
    setup(100);
    fireEvent.click(await screen.findByRole("button", { name: "Rose" }));
    expect(screen.getAllByRole("button", { name: /^Send Rose/ })).toHaveLength(1);
    expect(screen.getByRole("radiogroup", { name: "Quantity" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "×10" })).toBeInTheDocument();
  });
});

describe("Gift panel recipient chip", () => {
  it("shows the host's own picture, not the default avatar", async () => {
    api.mockReset();
    api.mockImplementation((path: string) => {
      if (path === "gifts") return Promise.resolve({ gifts });
      if (path === "wallet") return Promise.resolve({ wallet: { balance: 5, unlimited: false } });
      return new Promise(() => {});
    });
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <GiftPanel
          roomId="r1"
          host="h1"
          hostName="Host"
          hostAvatar="https://example.test/host.jpg"
          hosts={[]}
          onSent={vi.fn()}
          onTap={vi.fn()}
        />
      </QueryClientProvider>,
    );
    await screen.findByRole("button", { name: "Rose" });
    const img = container.querySelector('img[src="https://example.test/host.jpg"]');
    expect(img).not.toBeNull();
  });
});
