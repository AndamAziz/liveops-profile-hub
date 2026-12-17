import type React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const navigate = vi.fn();
vi.mock("@/lib/community.functions", () => ({ community: vi.fn() }));
vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-router")>()),
  useNavigate: () => navigate,
  Link: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <a className={className}>{children}</a>
  ),
}));
import { community } from "@/lib/community.functions";
import { RoomEnded } from "@/components/kt/room-ended";

const mocked = vi.mocked(community) as unknown as ReturnType<typeof vi.fn>;
const ME = "00000000-0000-4000-8000-000000000001";
const room = (n: number, host: string) => ({
  id: `00000000-0000-4000-8000-00000000020${n}`,
  title: `Room ${n}`,
  host_id: host,
  created_at: "2026-12-17T00:00:00Z",
  display_name: `Host ${n}`,
  username: `host${n}`,
  avatar_url: null,
  level: 1,
  viewer_count: n,
  battle_active: false,
});
const ENDED = room(1, "00000000-0000-4000-8000-000000000301");
const NEXT = room(2, "00000000-0000-4000-8000-000000000302");
const MINE = room(3, ME);

function setup(rooms: unknown[]) {
  navigate.mockReset();
  mocked.mockImplementation(async ({ data }: { data: { op: string } }) => {
    if (data.op === "live_rank") return { rooms: [] };
    return {
      self: {
        id: ME,
        display_name: "Me",
        username: "me",
        avatar_url: null,
        bio: "",
        level: 1,
        total_coins_sent: 0,
      },
      profiles: [],
      rooms,
      serverTime: "2026-12-17T00:00:00Z",
    };
  });
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RoomEnded roomId={ENDED.id} hostName="Host 1" hostAvatar={null} isHost={false} />
    </QueryClientProvider>,
  );
}

describe("RoomEnded", () => {
  it("moves viewers and guests to another LIVE, never the ended one or their own", async () => {
    setup([ENDED, MINE, NEXT]);
    await screen.findByText("Host 2");
    await waitFor(
      () =>
        expect(navigate).toHaveBeenCalledWith({
          to: "/room/$roomId",
          params: { roomId: NEXT.id },
          replace: true,
        }),
      { timeout: 5000 },
    );
  });
  it("goes to the For you video feed when no other LIVE is on", async () => {
    setup([ENDED, MINE]);
    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: "/home", replace: true }), {
      timeout: 5000,
    });
  });
});
