import { describe, expect, it, vi } from "vitest";
import { publicCardSchema } from "@/lib/public-card";
import { addShareHead, siteOrigin } from "@/lib/share-head";

const ID = "b99c4dcc-d6aa-4bd2-a46d-2509e152be4c";
const card = publicCardSchema.parse({
  kind: "video",
  id: ID,
  caption: "Newroz in Akre",
  video_path: "u/clip.mp4",
  thumb_path: "u/clip.jpg",
  likes: 10,
  comments: 2,
  author: { id: "e9c2c6e1-a877-4f6b-88d1-ef0e5583332b", display_name: "Saman" },
});
const page =
  '<!DOCTYPE html><html><head><title>Kurd Tik</title><meta property="og:title" content="Kurd Tik"/></head><body>app</body></html>';
const html = (status = 200, type = "text/html; charset=utf-8") =>
  new Response(page, { status, headers: { "content-type": type, "content-length": "999" } });
const req = (path: string, ua = "WhatsApp/2.23.20.0", init: RequestInit = {}) =>
  new Request(`http://127.0.0.1:3000${path}`, {
    ...init,
    headers: { host: "tik.andam.uk", "x-forwarded-proto": "https", "user-agent": ua },
  });
const storage = () => "https://x.supabase.co";

describe("link preview tags on shared pages", () => {
  it("gives a chat app robot the video's own title and picture", async () => {
    const load = vi.fn(async () => card);
    const res = await addShareHead(req(`/video/${ID}`), html(), load, storage);
    const body = await res.text();
    expect(load).toHaveBeenCalledWith("video", ID);
    expect(body.match(/<title>/g)).toHaveLength(1);
    expect(body).toContain("<title>Saman · Kurd Tik</title>");
    expect(body).toContain(`<meta property="og:url" content="https://tik.andam.uk/video/${ID}">`);
    expect(body).toContain(
      '<meta property="og:image" content="https://x.supabase.co/storage/v1/object/public/videos/u/clip.jpg">',
    );
    expect(body).not.toContain('content="Kurd Tik"/>');
    expect(res.headers.get("content-length")).toBeNull();
    expect(res.headers.get("vary")).toContain("user-agent");
    expect(res.status).toBe(200);
  });

  it("adds only the preview tags for a browser and keeps the app's title", async () => {
    const res = await addShareHead(
      req(`/v/${ID}`, "Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile Safari/537.36"),
      html(),
      async () => card,
      storage,
    );
    const body = await res.text();
    expect(body.match(/<title>/g)).toHaveLength(1);
    expect(body).toContain("<title>Kurd Tik</title>");
    expect(body).toContain('<meta property="og:title" content="Saman · Kurd Tik">');
    expect(body.indexOf("og:image")).toBeLessThan(body.indexOf("<title>"));
  });

  it("leaves every other page and answer alone", async () => {
    const load = vi.fn(async () => card);
    const same = async (request: Request, response: Response) => {
      const out = await addShareHead(request, response, load, storage);
      expect(out).toBe(response);
    };
    await same(req("/home"), html());
    await same(req(`/video/${ID}`, "WhatsApp", { method: "HEAD" }), html());
    await same(req(`/video/${ID}`), html(404));
    await same(req(`/video/${ID}`), html(200, "application/json"));
    expect(load).not.toHaveBeenCalled();
    load.mockResolvedValueOnce(null as never);
    await same(req(`/video/${ID}`), html());
    expect(load).toHaveBeenCalledTimes(1);
    const broken = html();
    expect(
      await addShareHead(
        req(`/video/${ID}`),
        broken,
        async () => Promise.reject(new Error("db")),
        storage,
      ),
    ).toBe(broken);
    expect(broken.bodyUsed).toBe(false);
  });

  it("uses the address the visitor reached and refuses odd hosts", () => {
    expect(siteOrigin(req("/x"))).toBe("https://tik.andam.uk");
    const odd = new Request("http://127.0.0.1:3299/x", {
      headers: { host: 'evil"><script>', "x-forwarded-proto": "https" },
    });
    expect(siteOrigin(odd)).toBe("https://tik.andam.uk");
    expect(siteOrigin(new Request("http://127.0.0.1:3299/x"))).toBe("http://127.0.0.1:3299");
  });
});
