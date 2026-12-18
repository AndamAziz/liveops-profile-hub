import { describe, expect, it } from "vitest";
import { HSTS, withSecurityHeaders } from "@/lib/security-headers";

const page = () => new Response("<html></html>", { headers: { "content-type": "text/html" } });

describe("security headers", () => {
  it("stops other sites from framing the app and adds the standard protections", () => {
    const r = withSecurityHeaders(new Request("https://tik.andam.uk/home"), page());
    expect(r.headers.get("x-frame-options")).toBe("SAMEORIGIN");
    expect(r.headers.get("content-security-policy")).toBe("frame-ancestors 'self'");
    expect(r.headers.get("x-content-type-options")).toBe("nosniff");
    expect(r.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(r.headers.get("strict-transport-security")).toBe(HSTS);
    const policy = r.headers.get("permissions-policy") ?? "";
    for (const used of [
      "camera",
      "microphone",
      "display-capture",
      "geolocation",
      "fullscreen",
      "screen-wake-lock",
      "picture-in-picture",
      "clipboard-read",
      "clipboard-write",
    ])
      expect(policy).toContain(`${used}=(self)`);
    expect(policy).toContain("usb=()");
    expect(policy).toContain("payment=()");
  });

  it("sends HSTS only over HTTPS, as nginx reports it", () => {
    const local = withSecurityHeaders(new Request("http://127.0.0.1:3000/"), page());
    expect(local.headers.get("strict-transport-security")).toBeNull();
    const proxied = withSecurityHeaders(
      new Request("http://127.0.0.1:3000/", { headers: { "x-forwarded-proto": "https" } }),
      page(),
    );
    expect(proxied.headers.get("strict-transport-security")).toBe(HSTS);
  });

  it("never replaces a header a route set and copies immutable answers", async () => {
    const own = new Response("x", { headers: { "referrer-policy": "no-referrer" } });
    expect(
      withSecurityHeaders(new Request("https://a.b/"), own).headers.get("referrer-policy"),
    ).toBe("no-referrer");
    const locked = Response.redirect("https://tik.andam.uk/home", 302);
    const r = withSecurityHeaders(new Request("https://a.b/"), locked);
    expect(r.status).toBe(302);
    expect(r.headers.get("location")).toBe("https://tik.andam.uk/home");
    expect(r.headers.get("x-frame-options")).toBe("SAMEORIGIN");
  });
});
