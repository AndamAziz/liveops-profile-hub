import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/community.functions", () => ({ community: vi.fn() }));
vi.mock("@/lib/live-hosts", () => ({ useLiveHosts: () => new Map<string, string>() }));
vi.mock("@/components/kt/verified", () => ({
  VerifiedTick: () => null,
  useHiddenLevels: () => undefined,
}));
vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-router")>()),
  useNavigate: () => vi.fn(),
}));
import { community } from "@/lib/community.functions";
import { FollowListSheet } from "@/components/kt/follow-list";

const mocked = vi.mocked(community) as unknown as ReturnType<typeof vi.fn>;
const ME = "00000000-0000-4000-8000-000000000001";
const person = (n: number, extra: Record<string, unknown> = {}) => ({
  id: `00000000-0000-4000-8000-00000000010${n}`,
  username: `user${n}`,
  display_name: `Person ${n}`,
  avatar_url: n % 2 ? "/a.png" : null,
  level: 10 + n,
  bio: "",
  followers_count: 5,
  badge_tier: "silver",
  following: true,
  follows_you: true,
  ...extra,
});

describe("follow list sheet", () => {
  it("has three tabs, searches, shows new posts and removes a follower", async () => {
    const calls: Record<string, unknown>[] = [];
    mocked.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
      calls.push(data);
      if (data["op"] === "friends_count") return { friends: 14 };
      if (data["op"] === "remove_follower") return { ok: true, removed: true };
      if (data["op"] === "follow_alerts")
        return { alerts: { following: true, posts: "personalised", lives: "personalised" } };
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
        rooms: [],
        serverTime: new Date().toISOString(),
        profiles: data["q"]
          ? [person(1)]
          : [
              person(1, { new_posts: 4 }),
              person(2, { following: false }),
              person(3, { new_posts: 12 }),
              person(4, { follows_you: false }),
            ],
      };
    });
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <FollowListSheet
          userId={ME}
          selfId={ME}
          tab="followers"
          onTab={() => {}}
          onClose={() => {}}
          counts={{ following: 1779, followers: 27 }}
          title="goodboy"
        />
      </QueryClientProvider>,
    );
    const tabs = await screen.findAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual([
      "Following 1,779",
      "Followers 27",
      expect.stringMatching(/^Friends/),
    ]);
    await waitFor(() => expect(tabs[2]!.textContent).toBe("Friends 14"));
    await screen.findByText("4 new posts");
    expect(screen.getByText("10+ new posts")).toBeTruthy();
    expect(screen.getByText("Follow back")).toBeTruthy();
    if (process.env["FL_SHOT"])
      (await import("node:fs")).writeFileSync(process.env["FL_SHOT"], document.body.innerHTML);

    fireEvent.click(screen.getAllByRole("button", { name: "More" })[0]!);
    fireEvent.click(await screen.findByText("Remove this follower"));
    if (process.env["FL_SHOT2"])
      (await import("node:fs")).writeFileSync(process.env["FL_SHOT2"], document.body.innerHTML);
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    await waitFor(() =>
      expect(calls).toContainEqual({ op: "remove_follower", target: person(1).id }),
    );
    await waitFor(() => expect(screen.queryByText("Person 1")).toBeNull());

    vi.useFakeTimers({ shouldAdvanceTime: true });
    fireEvent.change(screen.getByRole("searchbox", { name: "Search" }), {
      target: { value: "user1" },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    vi.useRealTimers();
    await waitFor(() =>
      expect(calls.some((c) => c["op"] === "directory" && c["q"] === "user1")).toBe(true),
    );
  });
});
