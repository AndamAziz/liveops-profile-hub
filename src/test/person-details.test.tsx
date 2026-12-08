import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/community-queries", async (orig) => ({
  ...(await orig<typeof import("@/lib/community-queries")>()),
  profileQuery: (target: string) => ({
    queryKey: ["community-profile", target],
    queryFn: async () => ({
      self: { id: "me" },
      profiles: [
        {
          id: target,
          username: "rival",
          display_name: "Rival Host",
          avatar_url: null,
          level: 12,
          bio: "",
          followers_count: 40,
          following: false,
        },
      ],
    }),
  }),
}));
vi.mock("@/lib/live-hosts", () => ({ useLiveHosts: () => new Map<string, string>() }));
vi.mock("@/lib/community.functions", () => ({ community: vi.fn() }));
vi.mock("@/components/kt/verified", () => ({ VerifiedTick: () => null }));
vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-router")>()),
  Link: ({ children, params }: { children: React.ReactNode; params?: { roomId?: string } }) => (
    <a data-room={params?.roomId}>{children}</a>
  ),
}));

import { PersonDetails } from "@/components/profile-preview";

function show(room: string | null, currentRoom = "mine") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <PersonDetails id="rival-id" room={room} currentRoom={currentRoom} />
    </QueryClientProvider>,
  );
}

describe("PersonDetails (PK opponent card)", () => {
  it("offers Watch LIVE for the other host's room beside Follow", async () => {
    show("their-room");
    const watch = await screen.findByText("Watch LIVE");
    expect(watch.closest("a")?.dataset["room"]).toBe("their-room");
    expect(screen.getByRole("button", { name: /^Follow$/ })).toBeTruthy();
    expect(watch.closest(".kt-person-cta")?.classList.contains("is-pair")).toBe(true);
  });

  it("does not offer Watch LIVE for the room already being watched", async () => {
    show("mine");
    await screen.findByRole("button", { name: /^Follow$/ });
    expect(screen.queryByText("Watch LIVE")).toBeNull();
  });
});
