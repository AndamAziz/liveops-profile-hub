import { describe, expect, it } from "vitest";
import { mergeFeed, type FeedLine } from "@/lib/chat-feed";

const gift = (id: string, userId: string, name: string, quantity = 1, at = 0): FeedLine => ({
  id,
  kind: "gift",
  at,
  userId,
  name: userId,
  avatar: null,
  level: 1,
  gift: { name, art: name.toLowerCase(), quantity },
});

describe("LIVE chat gift lines", () => {
  it("keeps one line per person and gift, counting every send", () => {
    let feed: FeedLine[] = [];
    for (let i = 1; i <= 5; i++) feed = mergeFeed(feed, [gift(`e${i}`, "kurdtik", "Rose", 1, i)]);
    expect(feed).toHaveLength(1);
    expect(feed[0]).toMatchObject({ id: "e1", at: 5, gift: { name: "Rose", quantity: 5 } });
  });

  it("gives another gift, or another person, its own line and moves the latest to the bottom", () => {
    let feed = mergeFeed(
      [],
      [gift("a", "kurdtik", "Rose", 1, 1), gift("b", "kurdtik", "Lion Family", 1, 2)],
    );
    feed = mergeFeed(feed, [gift("c", "jack", "Rose", 10, 3), gift("d", "kurdtik", "Rose", 10, 4)]);
    expect(feed.map((l) => `${l.userId}:${l.gift?.name}×${l.gift?.quantity}`)).toEqual([
      "kurdtik:Lion Family×1",
      "jack:Rose×10",
      "kurdtik:Rose×11",
    ]);
  });

  it("keeps a gift to another person on its own line, naming who it went to", () => {
    const to = (l: FeedLine, id: string, name: string): FeedLine => ({
      ...l,
      gift: { ...l.gift!, toId: id, to: name },
    });
    let feed = mergeFeed([], [to(gift("a", "kurdtik", "Rose", 1, 1), "h", "Host")]);
    feed = mergeFeed(feed, [
      to(gift("b", "kurdtik", "Rose", 1, 2), "g", "Saman"),
      to(gift("c", "kurdtik", "Rose", 2, 3), "h", "Host"),
    ]);
    expect(feed.map((l) => `${l.gift?.to}×${l.gift?.quantity}`)).toEqual(["Saman×1", "Host×3"]);
  });

  it("leaves other chat lines alone", () => {
    const join: FeedLine = {
      id: "j",
      kind: "join",
      at: 1,
      userId: "x",
      name: "x",
      avatar: null,
      level: 1,
    };
    expect(mergeFeed([join], [{ ...join, id: "j2", at: 2 }])).toHaveLength(2);
  });
});
