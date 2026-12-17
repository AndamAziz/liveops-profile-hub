import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ReactBubble, ReactionPicker } from "@/components/kt/stage-reactions";
import { interactionSchema } from "@/lib/live-interaction-schemas";
import { liveEventNames } from "@/lib/phase3-schemas";
import {
  addReaction,
  liveReactions,
  REACT_MS,
  REACTION_ROWS,
  reactNonce,
  reactSignal,
  STAGE_REACTIONS,
  type ShownReactions,
} from "@/lib/stage-reactions";

const room = "7d6f3c2e-1111-4a5b-9c8d-000000000002";

describe("stage emoji reactions", () => {
  it("has three rows of five: happy, sad and our own special ones", () => {
    expect(REACTION_ROWS.map((r) => r.id)).toEqual(["happy", "sad", "special"]);
    expect(REACTION_ROWS.flatMap((r) => r.keys)).toEqual([...STAGE_REACTIONS]);
    expect(REACTION_ROWS.every((r) => r.keys.length === 5)).toBe(true);
  });

  it("is a listened-to room signal and a checked interaction", () => {
    expect(liveEventNames).toContain("stage_react");
    expect(
      interactionSchema.safeParse({ op: "react", roomId: room, emoji: "kurdistan", nonce: "ab12" })
        .success,
    ).toBe(true);
    expect(interactionSchema.safeParse({ op: "react", roomId: room, emoji: "fire" }).success).toBe(
      true,
    );
    for (const bad of [
      { op: "react", roomId: room, emoji: "poop" },
      { op: "react", roomId: room, emoji: "fire", nonce: "no spaces!" },
      { op: "react", roomId: room, emoji: "fire", extra: 1 },
    ])
      expect(interactionSchema.safeParse(bad).success).toBe(false);
  });

  it("reads a broadcast and refuses anything it cannot show", () => {
    const at = "2026-12-17T20:00:00.000Z";
    expect(reactSignal({ userId: "u1", emoji: "crown", nonce: "n1", serverTime: at })).toEqual({
      userId: "u1",
      emoji: "crown",
      nonce: "n1",
      serverTime: Date.parse(at),
    });
    expect(reactSignal({ userId: "u1", emoji: "nope" })).toBeNull();
    expect(reactSignal({ emoji: "crown" })).toBeNull();
    expect(reactSignal(null)).toBeNull();
    expect(reactSignal({ userId: "u1", emoji: "sad" })).toMatchObject({ nonce: "", serverTime: 0 });
  });

  it("shows one per person, never the same one twice, and drops late ones", () => {
    const now = 1_000_000;
    let shown: ShownReactions = {};
    shown = addReaction(shown, { userId: "a", emoji: "smile", nonce: "x1" }, now);
    expect(shown["a"]).toMatchObject({ emoji: "smile", key: "a:x1" });
    // Its own copy coming back from the server changes nothing.
    expect(addReaction(shown, { userId: "a", emoji: "smile", nonce: "x1" }, now + 200)).toBe(shown);
    // A new one replaces theirs (and pops again: a new key).
    shown = addReaction(shown, { userId: "a", emoji: "fire", nonce: "x2" }, now + 900);
    expect(shown["a"]).toMatchObject({ emoji: "fire", key: "a:x2" });
    // Someone else's sits beside it.
    shown = addReaction(shown, { userId: "b", emoji: "cry", nonce: "" }, now + 1000);
    expect(Object.keys(shown)).toEqual(["a", "b"]);
    // A signal that arrives 6s+ late (server clock) is not shown.
    const late = { userId: "c", emoji: "wow" as const, nonce: "z", serverTime: now - 7000 };
    expect(addReaction(shown, late, now, now)).toBe(shown);
    expect(addReaction(shown, { ...late, serverTime: now - 1000 }, now, now)["c"]).toBeDefined();
  });

  it("leaves the stage after its time", () => {
    const shown: ShownReactions = {
      a: { emoji: "love", key: "a:1", at: 0 },
      b: { emoji: "sun", key: "b:1", at: 2000 },
    };
    expect(liveReactions(shown, REACT_MS - 1)).toBe(shown);
    expect(Object.keys(liveReactions(shown, REACT_MS))).toEqual(["b"]);
    expect(liveReactions(shown, 2000 + REACT_MS)).toEqual({});
    expect(reactNonce()).toMatch(/^[a-z0-9]{1,24}$/);
  });

  it("sends the tapped emoji from the picker", () => {
    const pick = vi.fn();
    render(<ReactionPicker onPick={pick} />);
    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(15);
    fireEvent.click(screen.getByRole("button", { name: "Kurdistan heart" }));
    fireEvent.click(screen.getByRole("button", { name: "Broken heart" }));
    expect(pick.mock.calls.map((c) => c[0])).toEqual(["kurdistan", "broken"]);
    // Every emoji is drawn (our own SVG), none is an empty button.
    for (const b of buttons) expect(b.querySelector("svg.kt-se")).not.toBeNull();
  });

  it("draws a bubble that keeps out of the way of taps", () => {
    const { container } = render(<ReactBubble emoji="crown" className="kt-room-react" />);
    const bubble = container.querySelector(".kt-react.kt-room-react")!;
    expect(bubble.getAttribute("aria-hidden")).toBe("true");
    expect(bubble.querySelector("svg.is-crown")).not.toBeNull();
  });
});
