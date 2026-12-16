import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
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
          username: "aram",
          display_name: "Aram Kurdi",
          avatar_url: null,
          level: 5,
          bio: "",
          followers_count: 3,
          following: false,
        },
      ],
    }),
  }),
}));
vi.mock("@/lib/live-hosts", () => ({ useLiveHosts: () => new Map<string, string>() }));
vi.mock("@/lib/community.functions", () => ({ community: vi.fn() }));
vi.mock("@/components/kt/verified", () => ({
  VerifiedTick: () => null,
  useHiddenLevels: () => undefined,
}));
vi.mock("@/components/community-account", () => ({ ProfileBody: () => <p>profile body</p> }));
vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-router")>()),
  Link: ({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) => (
    <a href="#page" onClick={onClick}>
      {children}
    </a>
  ),
}));

import { PersonDetails } from "@/components/profile-preview";
import { VideoGrid } from "@/components/kt/video-grid";
import { RoomLayer } from "@/components/kt/room-layer";
import { RoomLayerContext, pushView, type LayerView, type RoomLayerApi } from "@/lib/room-layer";
import type { VideoItem } from "@/lib/videos-schemas";

const VIDEO = {
  id: "v1",
  caption: "Newroz",
  video_url: "https://example.com/v.mp4",
  thumb_url: null,
  visibility: "public",
  views_count: 12,
  author: { id: "aram-id", display_name: "Aram Kurdi", username: "aram", avatar_url: null },
} as unknown as VideoItem;

function wrap(node: React.ReactNode, api: RoomLayerApi | null) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <RoomLayerContext.Provider value={api}>{node}</RoomLayerContext.Provider>
    </QueryClientProvider>,
  );
}

describe("in-LIVE profile layer", () => {
  it("keeps a sensible stack of views", () => {
    const a: LayerView = { kind: "profile", id: "a" };
    expect(pushView([a], { kind: "profile", id: "a" })).toEqual([a]);
    const b = pushView([a], { kind: "follows", id: "a", tab: "followers" });
    expect(pushView(b, { kind: "follows", id: "a", tab: "friends" })).toEqual([
      a,
      { kind: "follows", id: "a", tab: "friends" },
    ]);
    let long: LayerView[] = [];
    for (let i = 0; i < 20; i++) long = pushView(long, { kind: "profile", id: String(i) });
    expect(long).toHaveLength(12);
  });

  it("opens the profile over the LIVE from the person card instead of a new page", async () => {
    const open = vi.fn();
    const onLeave = vi.fn();
    wrap(<PersonDetails id="aram-id" onLeave={onLeave} />, {
      roomId: "r1",
      open,
      close: vi.fn(),
    });
    fireEvent.click(await screen.findByText("Profile"));
    expect(onLeave).toHaveBeenCalled();
    expect(open).toHaveBeenCalledWith({ kind: "profile", id: "aram-id" });
  });

  it("plays a profile's video in the layer, never leaving the LIVE", () => {
    const open = vi.fn();
    const { container } = wrap(<VideoGrid items={[VIDEO]} />, {
      roomId: "r1",
      open,
      close: vi.fn(),
    });
    expect(container.querySelector("a")).toBeNull();
    fireEvent.click(container.querySelector("button.kt-grid-item")!);
    expect(open).toHaveBeenCalledWith({ kind: "video", video: VIDEO });
  });

  it("outside a LIVE the grid still links to the video page", () => {
    const { container } = wrap(<VideoGrid items={[VIDEO]} />, null);
    expect(container.querySelector("a")).not.toBeNull();
  });

  it("goes back one step, or straight back to the LIVE", async () => {
    const onBack = vi.fn();
    const onClose = vi.fn();
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    wrap(
      <RoomLayer
        stack={[
          { kind: "profile", id: "aram-id" },
          { kind: "video", video: VIDEO },
        ]}
        onBack={onBack}
        onClose={onClose}
      />,
      { roomId: "r1", open: vi.fn(), close: onClose },
    );
    expect(document.querySelector(".kt-room-layer video")?.getAttribute("src")).toBe(
      VIDEO.video_url,
    );
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(onBack).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /Back to LIVE/ }));
    expect(onClose).toHaveBeenCalled();
  });
});
