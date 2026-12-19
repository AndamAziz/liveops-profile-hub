import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const navigate = vi.fn(() => Promise.resolve());
vi.mock("@/lib/stories.functions", () => ({ stories: vi.fn() }));
vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-router")>()),
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
  useNavigate: () => navigate,
}));

import { stories } from "@/lib/stories.functions";
import { StoryRingAvatar, cardShape } from "@/components/kt/stories";
import { ShareToStorySheet, canShareToStory } from "@/components/kt/story-share";
import { pushMessage } from "@/lib/push-text";
import { storyItemSchema } from "@/lib/stories-schemas";
import type { StoryGroup } from "@/lib/stories-schemas";
import type { VideoItem } from "@/lib/videos-schemas";

const run = vi.mocked(stories);
const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const S = "33333333-3333-4333-8333-333333333333";
const V = "44444444-4444-4444-8444-444444444444";

function group(extra: Partial<StoryGroup["stories"][number]> = {}): StoryGroup {
  return {
    user_id: B,
    name: "Rojan",
    username: "rojan",
    avatar_url: null,
    level: 3,
    seen: false,
    live_room: null,
    stories: [
      {
        id: S,
        media_path: `${B}/stories/abcdefgh.jpg`,
        media_type: "image",
        caption: "",
        created_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 3600_000).toISOString(),
        viewed: true,
        liked: false,
        ...extra,
      },
    ],
  };
}

function openViewer(g: StoryGroup, selfId = A) {
  run.mockImplementation(async ({ data }: { data: { op: string } }) =>
    data.op === "feed" ? { groups: [g] } : { ok: true },
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <StoryRingAvatar userId={g.user_id} selfId={selfId} name={g.name} avatar={null} size={80} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  // jsdom has no media playback.
  HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
  HTMLMediaElement.prototype.pause = vi.fn();
  run.mockReset();
  navigate.mockClear();
});

describe("Story likes", () => {
  it("likes someone's story with the heart and can take it back", async () => {
    openViewer(group());
    fireEvent.click(await screen.findByRole("button", { name: /Stories/ }));
    const heart = screen.getByRole("button", { name: "Like story" });
    await act(async () => fireEvent.click(heart));
    expect(run).toHaveBeenCalledWith({ data: { op: "like", story: S, on: true } });
    const on = screen.getByRole("button", { name: "Unlike story" });
    expect(on.getAttribute("aria-pressed")).toBe("true");
    await act(async () => fireEvent.click(on));
    expect(run).toHaveBeenCalledWith({ data: { op: "like", story: S, on: false } });
  });

  it("shows no heart on your own story, but the number of likes", async () => {
    openViewer({ ...group({ views: 4, likes: 2 }), user_id: A }, A);
    fireEvent.click(await screen.findByRole("button", { name: /Stories/ }));
    expect(screen.queryByRole("button", { name: "Like story" })).toBeNull();
    expect(document.querySelector(".kt-story-own-likes")?.textContent).toContain("2");
  });

  it("lets you see who watched your story, even when opened from your profile", async () => {
    openViewer({ ...group({ views: 1, likes: 0 }), user_id: A }, A);
    run.mockImplementation(async ({ data }: { data: { op: string } }) =>
      data.op === "feed"
        ? { groups: [{ ...group({ views: 1, likes: 0 }), user_id: A }] }
        : data.op === "viewers"
          ? {
              viewers: [
                {
                  user_id: B,
                  name: "Darin",
                  username: "darin",
                  avatar_url: null,
                  level: 1,
                  viewed_at: new Date().toISOString(),
                  liked: false,
                },
              ],
              likes: 0,
            }
          : { ok: true },
    );
    fireEvent.click(await screen.findByRole("button", { name: /Stories/ }));
    // The viewer sits on the page itself, never under the profile header or the tab bar.
    expect(document.querySelector(".kt-story-viewer")?.parentElement).toBe(document.body);
    fireEvent.click(document.querySelector(".kt-story-own button") as HTMLElement);
    expect(await screen.findByText("Darin")).toBeTruthy();
    expect(run).toHaveBeenCalledWith({ data: { op: "viewers", story: S } });
  });
});

describe("Videos shared to stories", () => {
  const shared = {
    video_id: V,
    video_url: "https://x/v.mp4",
    thumb_url: "https://x/t.jpg",
    duration: 12,
    author_id: A,
    author_name: "Hawre",
    author_username: "hawre",
    author_avatar: null,
  };

  it("plays the video in a card with its author, and a tap opens the video", async () => {
    openViewer(group({ media_path: `shared/${V}`, media_type: "video", shared }));
    fireEvent.click(await screen.findByRole("button", { name: /Stories/ }));
    expect(document.querySelector(".kt-story-shared-card video")?.getAttribute("src")).toBe(
      "https://x/v.mp4",
    );
    expect(document.querySelector(".kt-story-shared-by")?.textContent).toContain("@hawre");
    fireEvent.click(screen.getByRole("button", { name: "Watch video" }));
    expect(navigate).toHaveBeenCalledWith({ to: "/video/$videoId", params: { videoId: V } });
  });

  it("opens over the whole page, outside the profile header, so its styles never reach the viewer", async () => {
    openViewer(group({ media_path: `shared/${V}`, media_type: "video", shared }));
    fireEvent.click(await screen.findByRole("button", { name: /Stories/ }));
    const viewer = document.querySelector(".kt-story-viewer");
    expect(viewer?.parentElement).toBe(document.body);
  });

  it("keeps the video's own shape for the card, from 9:16 up to square", () => {
    expect(cardShape(null, null)).toBeCloseTo(9 / 16);
    expect(cardShape(720, 1280)).toBeCloseTo(9 / 16);
    expect(cardShape(1080, 1350)).toBeCloseTo(0.8);
    expect(cardShape(1920, 1080)).toBe(1);
  });

  it("parses a shared story item from the server", () => {
    const item = storyItemSchema.parse({ ...group().stories[0], shared });
    expect(item.shared?.video_id).toBe(V);
  });

  const video = {
    id: V,
    author: {
      id: A,
      display_name: "Hawre",
      username: "hawre",
      avatar_url: null,
      level: 5,
      following: false,
      is_self: false,
    },
    video_url: "https://x/v.mp4",
    thumb_url: "https://x/t.jpg",
    caption: "",
    visibility: "public",
  } as unknown as VideoItem;

  it("only public videos can go on a story", () => {
    expect(canShareToStory(video)).toBe(true);
    expect(canShareToStory({ ...video, visibility: "followers" } as VideoItem)).toBe(false);
    expect(canShareToStory(null)).toBe(false);
  });

  it("posts a video to your story with a caption", async () => {
    run.mockResolvedValue({ id: S, again: false } as never);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ShareToStorySheet video={video} onClose={() => {}} />
      </QueryClientProvider>,
    );
    fireEvent.change(screen.getByPlaceholderText("Add a caption…"), { target: { value: "Wow" } });
    expect(screen.getByText("3/150")).toBeTruthy();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /Post to story/ })));
    expect(run).toHaveBeenCalledWith({ data: { op: "share_video", video: V, caption: "Wow" } });
    expect(screen.getByRole("status").textContent).toContain("Added to your story");
  });
});

describe("Story notifications", () => {
  const row = { id: "n1", title: "", actor_id: A, actor_name: "Hawre" };
  it("says who liked a story or shared a video, in each language", () => {
    expect(pushMessage({ ...row, kind: "story_liked", body: S }, "en")?.body).toBe(
      "Hawre liked your story",
    );
    const shared = pushMessage({ ...row, kind: "story_shared", body: V }, "ckb");
    expect(shared?.url).toBe(`/video/${V}`);
    expect(shared?.body).toContain("ستۆری");
  });
});
