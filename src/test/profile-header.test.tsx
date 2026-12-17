import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/community.functions", () => ({ community: vi.fn(() => new Promise(() => {})) }));
vi.mock("@/lib/videos.functions", () => ({ videos: vi.fn(() => new Promise(() => {})) }));
vi.mock("@/lib/live-hosts", () => ({ useLiveHosts: () => new Map<string, string>() }));
vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-router")>()),
  Link: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <a className={className} href="#page">
      {children}
    </a>
  ),
  useNavigate: () => () => Promise.resolve(),
}));

import { ProfileBody } from "@/components/community-account";
import { ProfileBio } from "@/components/kt/profile-bio";
import { ProfileLinksRow } from "@/components/kt/profile-links";
import { directoryQuery, profileCoverQuery, profileLinksQuery } from "@/lib/community-queries";
import { creatorStatsQuery, videoFeedQuery } from "@/lib/video-queries";
import { konkanProfileQuery } from "@/components/kt/konkan-level";
import { storiesQuery } from "@/components/kt/stories";
import { placeFoldMore } from "@/lib/fold-more";
import { textDirection } from "@/lib/text-dir";

const ID = "1b1b1b1b-2c2c-4d4d-8e8e-3f3f3f3f3f3f";
const LINKS = {
  website: "https://mv.andam.uk/",
  instagram: null,
  snapchat: "kurd_tik",
  facebook: null,
  tiktok: null,
  youtube: null,
  whatsapp: null,
  telegram: "KurdTik",
};

function rect(left: number, top: number, width: number, height: number) {
  return {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
  } as DOMRect;
}

afterEach(() => vi.restoreAllMocks());

describe("profile header v2", () => {
  it("reads a text's direction from its first strong letter, like dir=auto", () => {
    expect(textDirection("Chicken can't fly 🐥 مریشک")).toBe("ltr");
    expect(textDirection("مریشک ناتوانێ بفرێ")).toBe("rtl");
    expect(textDirection("🔥 123 · سڵاو Kurd Tik")).toBe("rtl");
    expect(textDirection("📍 2026")).toBe("ltr");
  });

  it("shows the website as a round icon in the same row as the networks, after Konkan", () => {
    const { container } = render(
      <ProfileLinksRow
        links={LINKS}
        lead={
          <a className="kt-social is-konkan" href="#k">
            K
          </a>
        }
      />,
    );
    expect(container.querySelector(".kt-profile-site")).toBeNull();
    const row = container.querySelectorAll(".kt-profile-links > .kt-profile-socials > *");
    expect([...row].map((a) => a.className)).toEqual([
      "kt-social is-konkan",
      "kt-social is-website",
      "kt-social is-snapchat",
      "kt-social is-telegram",
    ]);
    const site = screen.getByRole("link", { name: "Open mv.andam.uk" });
    expect(site.getAttribute("href")).toBe(LINKS.website);
    expect(site.getAttribute("title")).toBe("mv.andam.uk");
    expect(site.getAttribute("target")).toBe("_blank");
  });

  it("puts the stats, bio and links under the picture and keeps the tick with the name", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    });
    const self = {
      id: ID,
      username: "andam",
      display_name: "▂▃▅▇🦂November🦂▇▅▃▂",
      avatar_url: null,
      bio: "Chicken can't fly🐥",
      level: 5,
    };
    client.setQueryData(directoryQuery().queryKey, { self, profiles: [], rooms: [] } as never);
    client.setQueryData(profileLinksQuery(ID).queryKey, LINKS as never);
    client.setQueryData(profileCoverQuery(ID).queryKey, null);
    client.setQueryData(creatorStatsQuery(ID).queryKey, {
      following: 48,
      followers: 50,
      likes: 47,
    } as never);
    client.setQueryData(konkanProfileQuery(ID).queryKey, null);
    client.setQueryData(storiesQuery(ID).queryKey, [] as never);
    client.setQueryData(["verified-accounts"], {
      verified: new Set([ID]),
      hiddenLevels: new Set<string>(),
      founders: new Set<string>(),
    });
    client.setQueryData(videoFeedQuery({ mode: "user", target: ID }).queryKey, {
      pages: [{ videos: [], hasMore: false }],
      pageParams: [0],
    } as never);
    const { container } = render(
      <QueryClientProvider client={client}>
        <ProfileBody id={ID} />
      </QueryClientProvider>,
    );
    await act(async () => {});
    const head = container.querySelector(".kt-profile-head.is-split")!;
    const main = head.querySelector(".kt-profile-main")!;
    expect([...main.children].map((c) => c.className)).toEqual(["kt-profile-id"]);
    const h1 = main.querySelector("h1")!;
    expect(h1.hasAttribute("data-fit-row")).toBe(true);
    expect(h1.querySelector(".kt-fit .kt-name")?.textContent).toBe(self.display_name);
    expect(h1.querySelector(".kt-verified")).not.toBeNull();
    const about = head.querySelector(":scope > .kt-profile-about")!;
    expect(about.querySelector(".kt-stats")).not.toBeNull();
    expect(about.querySelector(".kt-profile-bio-box .kt-profile-bio")?.textContent).toBe(self.bio);
    expect(about.querySelector(".kt-social.is-website")).not.toBeNull();
    expect(head.querySelector(":scope > .kt-profile-avatar")).not.toBeNull();
  });

  it("keeps a short bio as it is, with nothing extra", () => {
    const { container } = render(<ProfileBio text="Chicken can't fly🐥" />);
    expect(container.querySelector(".kt-profile-bio-more")).toBeNull();
    expect(container.querySelector(".kt-profile-bio-box")?.getAttribute("dir")).toBe("ltr");
  });

  it("folds a long bio with … more, opens on a tap and folds again, but not while selecting", () => {
    vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(140);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(59);
    const text = "مریشک ناتوانێ بفرێ 👇\nPUBG: 5383017064\n📍 Erbil\n🎮 LIVE every night";
    const { container } = render(<ProfileBio text={text} />);
    const box = container.querySelector(".kt-profile-bio-box")!;
    expect(box.getAttribute("dir")).toBe("rtl");
    expect(box.className).toContain("is-long");
    const more = screen.getByRole("button", { name: "more" });
    expect(more.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(more);
    expect(box.className).toContain("is-open");
    expect(screen.queryByRole("button", { name: "more" })).toBeNull();
    const bio = container.querySelector(".kt-profile-bio")!;
    vi.spyOn(window, "getSelection").mockReturnValue({
      toString: () => "5383017064",
    } as unknown as Selection);
    fireEvent.click(bio);
    expect(box.className).toContain("is-open");
    vi.spyOn(window, "getSelection").mockReturnValue({ toString: () => "" } as Selection);
    fireEvent.click(bio);
    expect(box.className).not.toContain("is-open");
    expect(screen.getByRole("button", { name: "more" })).not.toBeNull();
  });

  it("puts … more right after a short last line, or over the end of a full one", () => {
    const text = document.createElement("p");
    const more = document.createElement("button");
    text.getBoundingClientRect = () => rect(16, 0, 352, 59);
    more.getBoundingClientRect = () => rect(0, 0, 50, 19);
    let lines = [
      rect(16, 0, 330, 19),
      rect(16, 20, 300, 19),
      rect(16, 40, 164, 19),
      rect(16, 60, 200, 19), // folded away below the box
    ];
    vi.spyOn(document, "createRange").mockImplementation(
      () =>
        ({
          selectNodeContents: () => {},
          getClientRects: () => lines,
        }) as unknown as Range,
    );
    placeFoldMore(text, more, "ltr");
    expect(more.classList.contains("is-inline")).toBe(true);
    expect(more.style.getPropertyValue("--fold-at")).toBe("164px");

    lines = [rect(16, 0, 330, 19), rect(16, 20, 300, 19), rect(16, 40, 340, 19)];
    placeFoldMore(text, more, "ltr");
    expect(more.classList.contains("is-inline")).toBe(false);
    expect(more.style.getPropertyValue("--fold-at")).toBe("");

    // Right to left: the line ends on its left side, measured from the box's right edge.
    lines = [rect(40, 0, 328, 19), rect(60, 20, 308, 19), rect(250, 40, 118, 19)];
    placeFoldMore(text, more, "rtl");
    expect(more.style.getPropertyValue("--fold-at")).toBe("118px");
  });
});
