import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.fn();
const navigate = vi.fn(() => Promise.resolve());
vi.mock("@/lib/community-queries", async (orig) => ({
  ...(await orig<typeof import("@/lib/community-queries")>()),
  authenticatedApi: (...args: unknown[]) => api(...args),
}));
vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-router")>()),
  useNavigate: () => navigate,
}));

import { LiveElsewhere } from "@/components/kt/live-elsewhere";
import { isLiveHere, markLiveHere } from "@/lib/live-device";

const room = "7d6f3c2e-1111-4a5b-9c8d-000000000001";

describe("One LIVE per account", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    api.mockReset();
    navigate.mockClear();
  });

  it("knows which LIVEs this device started", () => {
    expect(isLiveHere(room)).toBe(false);
    markLiveHere(room);
    expect(isLiveHere(room)).toBe(true);
    for (let i = 0; i < 10; i++) markLiveHere(`other-${i}`);
    expect(isLiveHere(room)).toBe(false); // only the last few are kept
  });

  it("treats a LIVE started here before the check existed as this device's", () => {
    sessionStorage.setItem(`kt-live-mode:${room}`, "voice");
    expect(isLiveHere(room)).toBe(true);
  });

  it("asks first, then ends the LIVE on the other device and opens Go LIVE here", async () => {
    api.mockResolvedValue({});
    render(
      <QueryClientProvider client={new QueryClient()}>
        <LiveElsewhere roomId={room} title="Evening" />
      </QueryClientProvider>,
    );
    expect(screen.getByRole("alertdialog")).toHaveTextContent("You are LIVE on another device");
    expect(api).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "End it there and go LIVE here" }));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: "/studio", replace: true }));
    expect(api).toHaveBeenCalledWith("live/interactions", { op: "end_room", roomId: room });
  });

  it("leaves the other LIVE on when the person says not now", () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <LiveElsewhere roomId={room} />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(api).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith({ to: "/home" });
  });
});
