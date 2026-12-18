import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/community-queries", async (orig) => ({
  ...(await orig<typeof import("@/lib/community-queries")>()),
  authenticatedApi: () => new Promise(() => {}),
}));

import { LiveStage } from "@/components/kt/live-stage";
import { interactionSchema } from "@/lib/live-interaction-schemas";
import { pkSound, type PkSoundState } from "@/lib/pk-sound";

const room = "7d6f3c2e-1111-4a5b-9c8d-000000000002";
const other = "7d6f3c2e-1111-4a5b-9c8d-000000000003";

function side(sound: { muted: boolean; onToggle?: () => void }) {
  const { container } = render(
    <LiveStage
      roomId={other}
      host={{ id: "h2", name: "Noor", avatar: null }}
      guests={[]}
      selfId="me"
      publishing={false}
      startCamera={false}
      compact
      labelHost
      silent={sound.muted}
      hostSound={sound}
    />,
  );
  return container;
}

describe("PK: mic by the other host's name", () => {
  it("lets this room's host close and open that side's mic", () => {
    const toggle = vi.fn();
    const el = side({ muted: false, onToggle: toggle });
    const btn = el.querySelector(".kt-tile-label button.kt-tile-sound") as HTMLButtonElement;
    expect(btn).toBeTruthy();
    expect(btn.getAttribute("aria-pressed")).toBe("false");
    // A microphone, never a speaker (owner, 17 Dec).
    expect(btn.querySelector("svg.lucide-mic")).toBeTruthy();
    expect(btn.querySelector("svg[class*='volume']")).toBeNull();
    expect(
      side({ muted: true, onToggle: toggle }).querySelector(
        "button.kt-tile-sound svg.lucide-mic-off",
      ),
    ).toBeTruthy();
    // Sits before the name, inside the same label.
    expect(btn.nextElementSibling?.className).toContain("kt-tile-name");
    fireEvent.click(btn);
    expect(toggle).toHaveBeenCalledTimes(1);
  });

  it("shows viewers a quiet closed mic only while that side is muted", () => {
    expect(side({ muted: false }).querySelector(".kt-tile-sound")).toBeNull();
    const el = side({ muted: true });
    expect(el.querySelector("span.kt-tile-sound.is-off svg.lucide-mic-off")).toBeTruthy();
    expect(el.querySelector("button.kt-tile-sound")).toBeNull();
  });

  it("sends the switch as room_control opponent_mute for that room", () => {
    expect(
      interactionSchema.safeParse({
        op: "control",
        roomId: room,
        action: "opponent_mute",
        targetId: other,
        enabled: true,
      }).success,
    ).toBe(true);
  });
});

describe("PK: a closed mic cuts the sound both ways", () => {
  const A = "room-a";
  const B = "room-b";
  const C = "room-c";
  const state = (roomId: string, over: Partial<PkSoundState> = {}): PkSoundState => ({
    roomId,
    wish: {},
    opponentMuted: false,
    mutedRooms: [],
    mutedMe: [],
    ...over,
  });

  it("A closes B's mic: B is not heard in A, and A is not heard in B", () => {
    // In A's LIVE: A's own switch, which A can open again.
    expect(pkSound(state(A, { mutedRooms: [B] }), B)).toEqual({
      here: true,
      there: false,
      silent: true,
      canToggle: true,
    });
    // In B's LIVE the room reads A's switch as muted_me: A is silent there too, shown as a quiet
    // closed mic that only A can open.
    expect(pkSound(state(B, { mutedMe: [A] }), A)).toEqual({
      here: false,
      there: true,
      silent: true,
      canToggle: false,
    });
  });

  it("with three hosts only those two rooms stop hearing each other", () => {
    const inC = state(C);
    expect(pkSound(inC, A).silent).toBe(false);
    expect(pkSound(inC, B).silent).toBe(false);
    expect(pkSound(state(A, { mutedRooms: [B] }), C).silent).toBe(false);
    expect(pkSound(state(B, { mutedMe: [A] }), C).silent).toBe(false);
  });

  it("a tap shows at once, but never opens a mic the other host closed", () => {
    expect(pkSound(state(A, { mutedRooms: [B], wish: { [B]: false } }), B).silent).toBe(false);
    expect(pkSound(state(A, { wish: { [B]: true } }), B).silent).toBe(true);
    const both = state(B, { mutedRooms: [A], mutedMe: [A], wish: { [A]: false } });
    expect(pkSound(both, A)).toMatchObject({ here: false, silent: true, canToggle: false });
  });

  it("the old all-hosts switch still closes every other side, and a room never mutes itself", () => {
    const all = state(A, { opponentMuted: true });
    expect(pkSound(all, B).silent && pkSound(all, C).silent).toBe(true);
    expect(pkSound(all, A).silent).toBe(false);
  });
});
