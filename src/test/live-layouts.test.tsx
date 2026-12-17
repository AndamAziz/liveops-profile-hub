import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The media token never arrives: the stage stays "connecting" and renders its tiles only.
vi.mock("@/lib/community-queries", async (orig) => ({
  ...(await orig<typeof import("@/lib/community-queries")>()),
  authenticatedApi: () => new Promise(() => {}),
}));

import { LiveStage, type StageMember } from "@/components/kt/live-stage";
import { LiveCountdown } from "@/components/kt/live-countdown";
import { markCountdown } from "@/lib/live-device";
import { interactionSchema } from "@/lib/live-interaction-schemas";
import { STAGE_LAYOUTS, type StageLayout } from "@/lib/stage-layout";

const room = "7d6f3c2e-1111-4a5b-9c8d-000000000002";
const host: StageMember = { id: "host", name: "Karwan", avatar: null };
const guests: StageMember[] = [1, 2, 3].map((i) => ({
  id: `g${i}`,
  name: `Guest ${i}`,
  avatar: null,
  coins: 0,
}));

function stage(layout: StageLayout, selfId = "viewer", list = guests) {
  const { container } = render(
    <LiveStage
      roomId={room}
      host={host}
      guests={list}
      selfId={selfId}
      publishing={false}
      startCamera={false}
      layout={layout}
      onSelect={() => {}}
    />,
  );
  return container.querySelector(".kt-stage") as HTMLElement;
}

describe("LIVE stage layouts", () => {
  it("accepts the six layouts and nothing else", () => {
    for (const layout of STAGE_LAYOUTS)
      expect(
        interactionSchema.safeParse({ op: "engage", roomId: room, kind: "layout", layout }).success,
      ).toBe(true);
    expect(
      interactionSchema.safeParse({ op: "engage", roomId: room, kind: "layout", layout: "x" })
        .success,
    ).toBe(false);
  });

  it("shows a gift a guest just received, small, in front of their coins", () => {
    const list = guests.map((g, i) =>
      i === 1 ? { ...g, coins: 250, gift: { art: "rose", key: "rose-1" } } : g,
    );
    // "full" turns into equal tiles while someone is on the mic, so every layout shows the mark.
    for (const layout of STAGE_LAYOUTS) {
      const el = stage(layout, "viewer", list);
      const marks = el.querySelectorAll(".kt-tile-points .kt-tile-gift");
      expect(marks.length, layout).toBe(1);
      const pill = marks[0]!.closest(".kt-tile-points")!;
      expect(pill.firstElementChild).toBe(marks[0]);
      expect(pill.textContent).toContain("250");
      expect(marks[0]!.querySelector('[data-art="rose"], svg')).not.toBeNull();
      document.body.innerHTML = "";
    }
  });

  it("shows a guest's emoji reaction small on their name label, in every layout", () => {
    const list = guests.map((g, i) =>
      i === 2 ? { ...g, react: { emoji: "laugh" as const, key: "g3:abc" } } : g,
    );
    for (const layout of STAGE_LAYOUTS) {
      const el = stage(layout, "viewer", list);
      const bubbles = el.querySelectorAll(".kt-tile-label .kt-react");
      expect(bubbles.length, layout).toBe(1);
      expect(bubbles[0]!.closest(".kt-tile-label")!.textContent).toContain("Guest 3");
      expect(bubbles[0]!.querySelector("svg.kt-se.is-laugh")).not.toBeNull();
      document.body.innerHTML = "";
    }
    // A PK side's small guest squares show it on the name too.
    const { container } = render(
      <LiveStage
        roomId={room}
        host={host}
        guests={list}
        selfId="viewer"
        publishing={false}
        startCamera={false}
        compact
        onSelect={() => {}}
      />,
    );
    expect(container.querySelectorAll(".kt-tile-label .kt-react svg.is-laugh")).toHaveLength(1);
  });

  it("shows the host's picture in the middle when they fill the stage with the camera off", () => {
    const el = stage("panel", "viewer", []);
    expect(el.querySelector(".kt-tile.is-host .kt-tile-avatar")).not.toBeNull();
    expect(el.querySelector(".kt-tile.is-host .kt-tile-voicebg")).not.toBeNull();
    // Connecting is a quiet spinner, without text.
    expect(el.querySelector(".kt-stage-status small")).toBeNull();
  });

  it("panel: host full, guests in the side column", () => {
    const el = stage("panel");
    expect(el.classList.contains("is-panel")).toBe(true);
    expect(el.querySelectorAll(".kt-stage-side .kt-tile")).toHaveLength(3);
  });

  it("full screen: the host alone fills the LIVE", () => {
    const el = stage("full", "viewer", []);
    expect(el.classList.contains("is-layout-full")).toBe(true);
    expect(el.classList.contains("is-tiktok")).toBe(false);
    expect(el.querySelectorAll(".kt-tile")).toHaveLength(1);
  });

  it.each([
    [1, "2"],
    [2, "3"],
    [3, "4"],
  ] as const)(
    "full screen with %i on the mic: everyone in equal tall tiles, no free seats",
    (n, people) => {
      const el = stage("full", "viewer", guests.slice(0, n));
      expect(el.classList.contains("is-layout-duo")).toBe(true);
      expect(el.classList.contains("is-tiktok")).toBe(true);
      expect(el.dataset["people"]).toBe(people);
      expect(el.querySelectorAll(".kt-stage-grid > .kt-tile")).toHaveLength(n + 1);
      expect(el.querySelectorAll(".kt-tile-free")).toHaveLength(0);
      expect(el.querySelector(".kt-stage-grid > .kt-tile.is-host")).not.toBeNull();
      expect(el.textContent).toContain("Guest 1");
      document.body.innerHTML = "";
    },
  );

  it("roundtable: guests split down both sides", () => {
    const el = stage("roundtable");
    expect(el.querySelectorAll(".kt-stage-side.is-round.is-end .kt-tile")).toHaveLength(2);
    expect(el.querySelectorAll(".kt-stage-side.is-round.is-start .kt-tile")).toHaveLength(1);
  });

  it.each([
    ["grid", 2], // host + first guest large, 2 small guests + 2 free seats fill a row of 4
    ["fixed", 2], // 4 people + 2 free seats = two rows of 3
    ["spotlight", 1], // host wide, 3 guests + 1 free seat in a row of 4
  ] as const)("%s: everyone in tiles with free seats", (layout, free) => {
    const el = stage(layout);
    expect(el.classList.contains("is-tiktok")).toBe(true);
    expect(el.classList.contains(`is-layout-${layout}`)).toBe(true);
    expect(el.querySelectorAll(".kt-stage-grid > .kt-tile:not(.kt-tile-free)")).toHaveLength(4);
    expect(el.querySelectorAll(".kt-stage-grid > .kt-tile-free")).toHaveLength(free);
    // In tiles the host keeps a picture, like the guests.
    expect(el.querySelector(".kt-tile.is-host .kt-tile-avatar")).not.toBeNull();
  });
});

describe("Go LIVE countdown", () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it("counts 3, 2, 1 once after Go LIVE", () => {
    markCountdown(room);
    const { unmount } = render(<LiveCountdown roomId={room} />);
    expect(screen.getByRole("status").textContent).toBe("3");
    act(() => void vi.advanceTimersByTime(1000));
    expect(screen.getByRole("status").textContent).toBe("2");
    act(() => void vi.advanceTimersByTime(1000));
    expect(screen.getByRole("status").textContent).toBe("1");
    act(() => void vi.advanceTimersByTime(1000));
    expect(screen.queryByRole("status")).toBeNull();
    unmount();
    // Coming back to the room later shows no countdown.
    render(<LiveCountdown roomId={room} />);
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("Stage names, TikTok style", () => {
  it("picture opens gifts, name opens the profile, + follows until followed", () => {
    const onSelect = vi.fn();
    const onGift = vi.fn();
    const onFollow = vi.fn();
    const { container } = render(
      <LiveStage
        roomId={room}
        host={host}
        guests={[
          { id: "g1", name: "Shara", avatar: null, followed: false },
          { id: "g2", name: "Dilan", avatar: null, followed: true },
        ]}
        selfId="viewer"
        publishing={false}
        startCamera={false}
        layout="fixed"
        onSelect={onSelect}
        onGift={onGift}
        onFollow={onFollow}
      />,
    );
    // The grid knows its height in seats, so it can narrow itself to keep every row whole.
    const el = container.querySelector(".kt-stage") as HTMLElement;
    expect(el.style.getPropertyValue("--g-cols")).toBe("3");
    expect(el.style.getPropertyValue("--g-rows")).toBe("2");
    const g1 = container.querySelector('[data-member="g1"]')!;
    fireEvent.click(g1.querySelector(".kt-tile-avatar")!);
    expect(onGift).toHaveBeenCalledWith("g1");
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.click(g1.querySelector(".kt-tile-name")!);
    expect(onSelect).toHaveBeenCalledWith("g1");
    expect(screen.getAllByRole("button", { name: /^Follow / })).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Follow Shara" }));
    expect(onFollow).toHaveBeenCalledWith("g1");
    expect(onGift).toHaveBeenCalledTimes(1);
  });
});

describe("Host mic control on guest tiles", () => {
  it("mutes an open mic and gives a muted one back", () => {
    const onGuestMic = vi.fn();
    render(
      <LiveStage
        roomId={room}
        host={host}
        guests={[
          { id: "g1", name: "Shara", avatar: null },
          { id: "g2", name: "Dilan", avatar: null, muted: true },
        ]}
        selfId="host"
        publishing={false}
        startCamera={false}
        layout="panel"
        onGuestMic={onGuestMic}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Mute mic · Shara" }));
    expect(onGuestMic).toHaveBeenLastCalledWith("g1", true);
    fireEvent.click(screen.getByRole("button", { name: "Unmute mic · Dilan" }));
    expect(onGuestMic).toHaveBeenLastCalledWith("g2", false);
  });
});
