import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/community-queries", async (orig) => ({
  ...(await orig<typeof import("@/lib/community-queries")>()),
  authenticatedApi: () => new Promise(() => {}),
}));

import { LiveStage } from "@/components/kt/live-stage";
import { interactionSchema } from "@/lib/live-interaction-schemas";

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

describe("PK: speaker by the other host's name", () => {
  it("lets this room's host mute and unmute that side", () => {
    const toggle = vi.fn();
    const el = side({ muted: false, onToggle: toggle });
    const btn = el.querySelector(".kt-tile-label button.kt-tile-sound") as HTMLButtonElement;
    expect(btn).toBeTruthy();
    expect(btn.getAttribute("aria-pressed")).toBe("false");
    // Sits before the name, inside the same label.
    expect(btn.nextElementSibling?.className).toContain("kt-tile-name");
    fireEvent.click(btn);
    expect(toggle).toHaveBeenCalledTimes(1);
  });

  it("shows viewers a quiet muted icon only while that side is muted", () => {
    expect(side({ muted: false }).querySelector(".kt-tile-sound")).toBeNull();
    const el = side({ muted: true });
    expect(el.querySelector("span.kt-tile-sound.is-off")).toBeTruthy();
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
