import { describe, expect, it } from "vitest";
import { createOwnerBook, mediaTabId, validTab } from "@/lib/media-owner";
import { mediaTokenSchema } from "@/lib/live-interaction-schemas";

describe("media owner book", () => {
  it("tells a page whether the newest token for its account and room was its own", () => {
    let t = 0;
    const book = createOwnerBook(() => t);
    expect(book.owner("u1", "r1", "tabAAAA")).toBe("unknown");
    book.note("u1", "r1", "tabAAAA");
    expect(book.owner("u1", "r1", "tabAAAA")).toBe("this");
    // Another page (another tab or device) of the same account took the stage.
    book.note("u1", "r1", "tabBBBB");
    expect(book.owner("u1", "r1", "tabAAAA")).toBe("other");
    expect(book.owner("u1", "r1", "tabBBBB")).toBe("this");
    // A page without an id (an older page) also counts as another page.
    book.note("u1", "r1", null);
    expect(book.owner("u1", "r1", "tabBBBB")).toBe("other");
    // Other rooms and accounts are separate; old entries are forgotten.
    expect(book.owner("u2", "r1", "tabBBBB")).toBe("unknown");
    book.note("u1", "r2", "tabAAAA");
    t += 13 * 60 * 60 * 1000;
    expect(book.owner("u1", "r2", "tabAAAA")).toBe("unknown");
  });

  it("gives every page one valid id and accepts it in token requests", () => {
    const tab = mediaTabId();
    expect(validTab(tab)).toBe(true);
    expect(mediaTabId()).toBe(tab);
    const roomId = "00000000-0000-4000-8000-000000000001";
    expect(mediaTokenSchema.safeParse({ roomId, tab, probe: true }).success).toBe(true);
    expect(mediaTokenSchema.safeParse({ roomId }).success).toBe(true);
    expect(mediaTokenSchema.safeParse({ roomId, tab: "bad tab!" }).success).toBe(false);
  });
});
