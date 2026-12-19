import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { I18nProvider } from "@/lib/i18n";
import { COIN_RESET_AT } from "@/lib/coin-reset";

vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-router")>()),
  Link: ({ children, to, onClick }: { children: ReactNode; to: string; onClick?: () => void }) => (
    <a href={to} onClick={onClick}>
      {children}
    </a>
  ),
}));
import { CoinResetCard, resetCardSeen } from "@/components/kt/coin-reset-card";

const before = () => COIN_RESET_AT - 3 * 86_400_000;
const after = () => COIN_RESET_AT + 1000;

function show(path: string, now = before) {
  vi.useFakeTimers();
  const r = render(
    <I18nProvider>
      <CoinResetCard userId="u1" pathname={path} now={now} delay={100} />
    </I18nProvider>,
  );
  act(() => vi.advanceTimersByTime(150));
  return r;
}

describe("one-time coin reset card", () => {
  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
    document.body.innerHTML = "";
  });

  it("shows once on the main pages and remembers Got it", () => {
    const r = show("/home");
    expect(screen.getByRole("dialog").textContent).toContain(
      "Test coins are removed from every wallet. Founders get 10,000 coins.",
    );
    expect(screen.getByText("Your level stays as it is.")).toBeTruthy();
    fireEvent.click(screen.getByText("Got it"));
    expect(r.container.textContent).toBe("");
    expect(resetCardSeen("u1")).toBe(true);
    r.unmount();
    const again = show("/home");
    expect(again.container.textContent).toBe("");
  });

  it("never shows inside a LIVE, after the reset, or over the welcome steps", () => {
    const a = show("/room/abc");
    expect(a.container.textContent).toBe("");
    a.unmount();
    const b = show("/home", after);
    expect(b.container.textContent).toBe("");
    b.unmount();
    vi.useRealTimers();
    const welcome = document.createElement("div");
    welcome.className = "kt-welcome";
    document.body.appendChild(welcome);
    const c = show("/live");
    expect(c.container.textContent).toBe("");
    welcome.remove();
    act(() => vi.advanceTimersByTime(150));
    expect(c.container.textContent).toContain("Got it");
  });
});
