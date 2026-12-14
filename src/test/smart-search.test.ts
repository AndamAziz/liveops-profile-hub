import { beforeEach, describe, expect, it } from "vitest";
import {
  clearSearches,
  forgetSearch,
  highlightParts,
  recentSearches,
  rememberSearch,
  searchSuggestSchema,
} from "@/lib/smart-search";

describe("smart search helpers", () => {
  beforeEach(() => localStorage.clear());

  it("keeps recent searches newest first, without case duplicates, at most 10", () => {
    rememberSearch("Saman");
    rememberSearch("#kurdistan");
    rememberSearch("saman");
    expect(recentSearches()).toEqual(["saman", "#kurdistan"]);
    for (let i = 0; i < 12; i++) rememberSearch(`q${i}`);
    expect(recentSearches()).toHaveLength(10);
    forgetSearch("q11");
    expect(recentSearches()[0]).toBe("q10");
    clearSearches();
    expect(recentSearches()).toEqual([]);
  });

  it("highlights the typed part, ignoring a leading @ or #", () => {
    expect(highlightParts("Farhad hawlre", "haw")).toEqual(["Farhad ", "haw", "lre"]);
    expect(highlightParts("saman", "@SAM")).toEqual(["", "sam", "an"]);
    expect(highlightParts("saman", "zzz")).toEqual(["saman", "", ""]);
  });

  it("parses the server answer", () => {
    const r = searchSuggestSchema.parse({
      people: [
        {
          id: "a",
          display_name: "Saman",
          username: "saman",
          avatar_url: null,
          level: 50,
          verified: false,
          following: true,
          follows_you: true,
          followers_count: 4,
          live_room_id: null,
        },
      ],
      tags: [{ tag: "kurdistan", videos: 6, views: null }],
    });
    expect(r.tags[0]?.views).toBe(0);
    expect(r.people[0]?.username).toBe("saman");
  });
});
