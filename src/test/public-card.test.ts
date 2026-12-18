import { describe, expect, it } from "vitest";
import {
  PREVIEW_BOT,
  appPath,
  injectShareHead,
  publicCardSchema,
  publicPath,
  rememberAfterAuth,
  shareHeadHtml,
  shareMeta,
  sharePath,
  takeAfterAuth,
  videoFileUrl,
} from "@/lib/public-card";

const ID = "b99c4dcc-d6aa-4bd2-a46d-2509e152be4c";
const USER = "e9c2c6e1-a877-4f6b-88d1-ef0e5583332b";
const ORIGIN = "https://tik.andam.uk";
const STORAGE = "https://x.supabase.co";

const video = publicCardSchema.parse({
  kind: "video",
  id: ID,
  caption: 'Erbil <night> & "fun"',
  video_path: `${USER}/clip.mp4`,
  thumb_path: `${USER}/clip.jpg`,
  likes: 1520,
  comments: 7,
  views: 9000,
  author: { id: USER, display_name: "Saman", username: "saman", avatar_url: null, verified: true },
});

const page = `<!DOCTYPE html><html><head><meta charSet="utf-8"/><title>Kurd Tik</title><meta name="description" content="Kurd Tik community"/><meta property="og:title" content="Kurd Tik"/><meta name="twitter:card" content="summary_large_image"/><link rel="icon" href="/favicon.ico"/></head><body><div id="app"></div></body></html>`;

describe("shared links", () => {
  it("knows which video, profile or LIVE a path shows", () => {
    expect(sharePath(`/video/${ID}`)).toEqual({ kind: "video", id: ID });
    expect(sharePath(`/v/${ID.toUpperCase()}/`)).toEqual({ kind: "video", id: ID });
    expect(sharePath(`/profile/${USER}`)).toEqual({ kind: "profile", id: USER });
    expect(sharePath(`/u/${USER}`)).toEqual({ kind: "profile", id: USER });
    expect(sharePath(`/room/${ID}`)).toEqual({ kind: "room", id: ID });
    expect(sharePath(`/l/${ID}`)).toEqual({ kind: "room", id: ID });
    expect(sharePath("/video/not-an-id")).toBeNull();
    expect(sharePath(`/video/${ID}/comments`)).toBeNull();
    expect(sharePath("/home")).toBeNull();
    expect(appPath("profile", USER)).toBe(`/profile/${USER}`);
    expect(publicPath("room", ID)).toBe(`/l/${ID}`);
    expect(videoFileUrl(STORAGE, "a b/c.jpg")).toBe(
      `${STORAGE}/storage/v1/object/public/videos/a%20b/c.jpg`,
    );
  });

  it("builds a preview with the video's picture, name and numbers", () => {
    const m = shareMeta(video, ORIGIN, STORAGE);
    expect(m.title).toBe("Saman (@saman) · Kurd Tik");
    expect(m.description).toBe('Erbil <night> & "fun" · 1.5K likes · 7 comments');
    expect(m.image).toBe(`${STORAGE}/storage/v1/object/public/videos/${USER}/clip.jpg`);
    expect(m.url).toBe(`${ORIGIN}/video/${ID}`);
    expect(m.large).toBe(true);
  });

  it("falls back to the Kurd Tik picture and marks a LIVE that is on", () => {
    const room = publicCardSchema.parse({
      kind: "room",
      id: ID,
      title: "Music night",
      live: true,
      viewers: 42,
      likes: 3000,
      host: { id: USER, display_name: "", username: "saman" },
    });
    const m = shareMeta(room, ORIGIN, STORAGE);
    expect(m.title).toBe("🔴 LIVE · saman · Kurd Tik");
    expect(m.description).toBe("Music night · 42 watching · 3K likes");
    expect(m.image).toBe(`${ORIGIN}/share/kurdtik-share.jpg`);
    const profile = publicCardSchema.parse({
      kind: "profile",
      id: USER,
      display_name: "Saman",
      username: "saman",
      bio: "x".repeat(400),
      followers: 12,
      likes: 0,
    });
    const p = shareMeta(profile, ORIGIN, STORAGE);
    expect(p.description.length).toBeLessThanOrEqual(200);
    expect(p.description.endsWith("…")).toBe(true);
  });

  it("escapes the tags and leaves the title out for browsers", () => {
    const m = shareMeta(video, ORIGIN, STORAGE);
    const robot = shareHeadHtml(m);
    expect(robot).toContain("<title>Saman (@saman) · Kurd Tik</title>");
    expect(robot).toContain(
      '<meta property="og:description" content="Erbil &lt;night&gt; &amp; &quot;fun&quot; · 1.5K likes · 7 comments">',
    );
    expect(robot).not.toContain("<night>");
    const browser = shareHeadHtml(m, false);
    expect(browser).not.toContain("<title>");
    expect(browser).not.toContain('name="description"');
    expect(browser).toContain('property="og:image"');
  });

  it("puts the link's tags first and strips the general ones only for robots", () => {
    const m = shareMeta(video, ORIGIN, STORAGE);
    const forBot = injectShareHead(page, shareHeadHtml(m), true);
    expect(forBot.match(/<title>/g)).toHaveLength(1);
    expect(forBot).toContain("<title>Saman (@saman) · Kurd Tik</title>");
    expect(forBot).not.toContain('content="Kurd Tik community"');
    expect(forBot).not.toContain('<meta property="og:title" content="Kurd Tik"/>');
    expect(forBot).toContain('<meta charSet="utf-8"/>');
    expect(forBot).toContain('<link rel="icon" href="/favicon.ico"/>');
    expect(forBot.indexOf('property="og:title"')).toBeLessThan(forBot.indexOf("charSet"));
    const forBrowser = injectShareHead(page, shareHeadHtml(m, false), false);
    expect(forBrowser.match(/<title>/g)).toHaveLength(1);
    expect(forBrowser).toContain("<title>Kurd Tik</title>");
    expect(forBrowser).toContain('<meta property="og:title" content="Kurd Tik"/>');
    expect(forBrowser.indexOf("og:image")).toBeLessThan(forBrowser.indexOf("<title>"));
    expect(injectShareHead("no head here", "<x>", true)).toBe("no head here");
  });

  it("recognises the preview robots of chat apps", () => {
    for (const ua of [
      "WhatsApp/2.23.20.0",
      "TelegramBot (like TwitterBot)",
      "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
      "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)",
      "Viber/21.0",
    ])
      expect(PREVIEW_BOT.test(ua)).toBe(true);
    expect(
      PREVIEW_BOT.test(
        "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36",
      ),
    ).toBe(false);
  });

  it("opens the shared thing once after signing in", () => {
    rememberAfterAuth(`/video/${ID}`);
    expect(takeAfterAuth()).toBe(`/video/${ID}`);
    expect(takeAfterAuth()).toBeNull();
    rememberAfterAuth(`/u/${USER}`);
    expect(takeAfterAuth()).toBe(`/profile/${USER}`);
    rememberAfterAuth("https://evil.example/phish");
    expect(takeAfterAuth()).toBeNull();
    rememberAfterAuth("//evil.example/video/x");
    expect(takeAfterAuth()).toBeNull();
  });
});
