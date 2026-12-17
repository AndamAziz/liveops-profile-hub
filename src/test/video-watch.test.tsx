import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/videos.functions", () => ({ videos: vi.fn() }));
vi.mock("@/lib/community.functions", () => ({ community: vi.fn() }));
vi.mock("@/lib/live-hosts", () => ({ useLiveHosts: () => new Map<string, string>() }));
vi.mock("@/components/kt/verified", () => ({
  VerifiedTick: () => null,
  useHiddenLevels: () => undefined,
}));
vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-router")>()),
  Link: ({ children }: { children: ReactNode }) => <a>{children}</a>,
}));
import { videos } from "@/lib/videos.functions";
import { VideoSlide } from "@/components/kt/video-slide";
import type { VideoItem } from "@/lib/videos-schemas";

const mocked = vi.mocked(videos) as unknown as ReturnType<typeof vi.fn>;
// jsdom has no media playback.
Object.defineProperty(HTMLMediaElement.prototype, "play", {
  configurable: true,
  value: () => Promise.resolve(),
});
Object.defineProperty(HTMLMediaElement.prototype, "pause", { configurable: true, value: () => {} });

const video = {
  id: "00000000-0000-4000-8000-0000000000aa",
  author: {
    id: "00000000-0000-4000-8000-0000000000bb",
    display_name: "Saman",
    username: "saman",
    avatar_url: null,
    level: 3,
    following: false,
    is_self: false,
  },
  caption: "",
  created_at: new Date().toISOString(),
  visibility: "public",
  video_url: "/v.mp4",
  thumb_url: null,
  liked: false,
  likes_count: 0,
  saved: false,
  saves_count: 0,
  comments_count: 0,
  shares_count: 0,
  sound_title: null,
} as unknown as VideoItem;

describe("feed video watch time", () => {
  it("counts the view after 2.5s, then sends the watched time and completion on leaving", async () => {
    let release!: () => void;
    const calls: Record<string, unknown>[] = [];
    mocked.mockImplementation(({ data }: { data: Record<string, unknown> }) => {
      calls.push(data);
      return calls.length === 1
        ? new Promise((resolve) => (release = () => resolve({ ok: true })))
        : Promise.resolve({ ok: true });
    });
    const qc = new QueryClient();
    const slide = (active: boolean) => (
      <QueryClientProvider client={qc}>
        <VideoSlide video={video} active={active} near onComments={() => {}} onShare={() => {}} />
      </QueryClientProvider>
    );
    const { container, rerender } = render(slide(true));
    const el = container.querySelector("video")!;
    let now = 0;
    Object.defineProperty(el, "currentTime", { get: () => now, set: (v: number) => (now = v) });
    Object.defineProperty(el, "duration", { get: () => 10 });
    const tick = (t: number) => {
      now = t;
      el.dispatchEvent(new Event("timeupdate"));
    };

    for (let t = 0; t <= 2.25; t += 0.25) tick(t);
    expect(calls).toHaveLength(0);
    tick(2.5);
    expect(calls).toEqual([{ op: "view", video: video.id, watchedMs: 2500, completed: false }]);

    for (let t = 2.75; t <= 9.75; t += 0.25) tick(t);
    tick(0.25); // looped
    rerender(slide(false));
    // The update waits for the first view to be saved.
    expect(calls).toHaveLength(1);
    await act(async () => {
      release();
      await Promise.resolve();
    });
    await vi.waitFor(() => expect(calls).toHaveLength(2));
    expect(calls[1]).toEqual({ op: "view", video: video.id, watchedMs: 10250, completed: true });
  });
});
