import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BlockedPeople } from "@/components/kt/blocked-people";
import { liveBlocksSchema, roomBlockedListSchema } from "@/lib/room-blocks";

describe("blocked people list", () => {
  it("shows who is blocked or muted with one-tap buttons", () => {
    const onUndo = vi.fn();
    render(
      <BlockedPeople
        busy=""
        onUndo={onUndo}
        people={[
          { id: "a", name: "Saman", username: "saman", avatar: null, blocked: true, muted: false },
          { id: "b", name: "Snow", username: "snow", avatar: null, blocked: false, muted: true },
        ]}
      />,
    );
    expect(screen.getByText("Saman")).toBeTruthy();
    expect(screen.getByText("Blocked · @saman")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Unblock" }));
    expect(onUndo).toHaveBeenCalledWith("a", "unblock");
    fireEvent.click(screen.getByRole("button", { name: "Unmute" }));
    expect(onUndo).toHaveBeenCalledWith("b", "unmute");
  });

  it("says when nobody is blocked", () => {
    render(<BlockedPeople busy="" onUndo={() => undefined} people={[]} />);
    expect(screen.getByText("Nobody is blocked")).toBeTruthy();
  });

  it("reads the server's lists", () => {
    const row = { id: "a", name: "KurdTIk", username: "kurdtik", avatar: null };
    expect(
      roomBlockedListSchema.parse([{ ...row, blocked: true, muted_until: null }])[0]!.blocked,
    ).toBe(true);
    expect(liveBlocksSchema.parse([{ ...row, room: "r" }])[0]!.room).toBe("r");
  });
});
