import { describe, expect, it } from "vitest";
import { cleanLinks, socialHandle, socialUrl, websiteLabel, websiteUrl } from "@/lib/profile-links";
import { communityRequestSchema } from "@/lib/community-schemas";

describe("profile links", () => {
  it("reads handles typed or pasted as links", () => {
    expect(socialHandle("instagram", "@kurd.tik")).toBe("kurd.tik");
    expect(socialHandle("instagram", "https://www.instagram.com/kurd.tik/?hl=en")).toBe("kurd.tik");
    expect(socialHandle("snapchat", "snapchat.com/add/kurd-tik")).toBe("kurd-tik");
    expect(socialHandle("tiktok", "https://www.tiktok.com/@november11_19")).toBe("november11_19");
    expect(socialHandle("facebook", "fb.com/kurdtik")).toBe("kurdtik");
    expect(socialHandle("instagram", "")).toBe("");
  });

  it("refuses other sites and bad handles", () => {
    expect(socialHandle("instagram", "https://evil.com/kurd")).toBeNull();
    expect(socialHandle("tiktok", "name with space")).toBeNull();
    expect(socialHandle("facebook", "a_b")).toBeNull();
  });

  it("keeps websites to http(s)", () => {
    expect(websiteUrl("mv.andam.uk")).toBe("https://mv.andam.uk/");
    expect(websiteUrl("http://example.com/a")).toBe("http://example.com/a");
    expect(websiteUrl("javascript:alert(1)")).toBeNull();
    expect(websiteUrl("data:text/html,x")).toBeNull();
    expect(websiteUrl("localhost")).toBeNull();
    expect(websiteUrl("https://user:pw@example.com")).toBeNull();
    expect(websiteUrl("")).toBe("");
    expect(websiteLabel("https://www.mv.andam.uk/")).toBe("mv.andam.uk");
  });

  it("builds the profile pages and names the bad field", () => {
    expect(socialUrl("tiktok", "kurd_tik")).toBe("https://www.tiktok.com/@kurd_tik");
    expect(socialUrl("snapchat", "kurd")).toBe("https://www.snapchat.com/add/kurd");
    const bad = cleanLinks({ website: "x", instagram: "", snapchat: "", facebook: "", tiktok: "" });
    expect(bad).toEqual({ ok: false, field: "website" });
    const ok = cleanLinks({
      website: "andam.uk",
      instagram: "@a.b",
      snapchat: "",
      facebook: "",
      tiktok: "tiktok.com/@ab",
    });
    expect(ok).toEqual({
      ok: true,
      links: { website: "https://andam.uk/", instagram: "a.b", snapchat: "", facebook: "", tiktok: "ab" },
    });
    expect(
      communityRequestSchema.safeParse({ op: "save_links", links: { website: "a.com" } }).success,
    ).toBe(true);
  });
});
