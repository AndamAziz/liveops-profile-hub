import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.fn();
vi.mock("@/lib/community-queries", async (orig) => ({
  ...(await orig<typeof import("@/lib/community-queries")>()),
  authenticatedApi: (...args: unknown[]) => api(...args),
}));
vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-router")>()),
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
  useNavigate: () => () => Promise.resolve(),
}));

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RoomSettings } from "@/components/community-room";
import { publishStage, registerStage } from "@/lib/stage-control";

function Queries({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

const room = "7d6f3c2e-1111-4a5b-9c8d-000000000009";
const base = {
  roomId: room,
  selfId: "me",
  opponent: null,
  opponentMuted: false,
  keywords: ["spam"],
  enabled: true,
  background: null,
  onDone: () => {},
  onViewers: () => {},
};
// Filters needs canvas capture, which jsdom lacks, so it is left out of the lists below.
const labels = (el: HTMLElement) =>
  [...el.querySelectorAll(".kt-tool > span")].map((s) => s.textContent);

describe("Room controls and My seat", () => {
  let off: () => void;
  beforeEach(() => {
    api.mockReset();
    api.mockResolvedValue({ ok: true });
    const done = () => Promise.resolve();
    off = registerStage(room, { mic: done, camera: done, flip: done });
    publishStage(room, { ready: true, mic: true, camera: false, micLocked: false });
  });
  afterEach(() => off());

  it("host: emojis on top, then round tools with one word each, no cards or descriptions", async () => {
    const react = vi.fn();
    const dice = vi.fn();
    const { container } = render(
      <RoomSettings
        {...base}
        isHost
        onAir
        onReact={react}
        onDice={dice}
        onKonkan={() => {}}
        onLeavePk={() => Promise.resolve()}
      />,
    );
    const list = container.firstElementChild as HTMLElement;
    expect(list.firstElementChild!.className).toContain("kt-react-pick");
    expect(labels(list)).toEqual([
      "Camera",
      "Flip",
      "Mic",
      "Background",
      "Dice",
      "Konkan",
      "Comments",
      "Viewers",
      "Keyword filters",
      "Unblock",
      "Leave PK",
    ]);
    // The old cards and their long lines are gone.
    expect(list.querySelector(".kt-dice-start, .kt-bgpick, .kt-settings-row, details")).toBeNull();
    expect(list.textContent).not.toContain("Roll two dice");
    fireEvent.click(within(list).getByRole("button", { name: "Fire" }));
    expect(react).toHaveBeenCalledWith("fire");
    fireEvent.click(within(list).getByRole("button", { name: "Dice" }));
    expect(dice).toHaveBeenCalledTimes(1);
  });

  it("opens the rarer settings in one small panel under the tools", async () => {
    render(<RoomSettings {...base} isHost onAir onReact={() => {}} />, { wrapper: Queries });
    expect(screen.queryByPlaceholderText("Words separated by commas")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Keyword filters" }));
    const words = screen.getByPlaceholderText("Words separated by commas") as HTMLInputElement;
    expect(words.value).toBe("spam");
    fireEvent.change(words, { target: { value: "spam, scam " } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save" }));
    });
    expect(api).toHaveBeenCalledWith("live/interactions", {
      op: "control",
      roomId: room,
      action: "settings",
      keywords: ["spam", "scam"],
      enabled: true,
    });
    // Unblock replaces it (one panel at a time) with everyone blocked or muted in this LIVE.
    const blockedId = "6d3147cc-1111-4a5b-9c8d-000000000001";
    api.mockImplementation(async (_path: string, body: { op: string }) =>
      body.op === "room_blocked"
        ? {
            people: [
              {
                id: blockedId,
                name: "Snow",
                username: "snow",
                avatar: null,
                blocked: true,
                muted_until: null,
              },
            ],
          }
        : {},
    );
    fireEvent.click(screen.getByRole("button", { name: "Unblock" }));
    expect(screen.queryByPlaceholderText("Words separated by commas")).toBeNull();
    expect(await screen.findByText("Snow")).toBeTruthy();
    const unblock = screen.getAllByRole("button", { name: "Unblock" }).at(-1)!;
    await act(async () => {
      fireEvent.click(unblock);
    });
    expect(api).toHaveBeenCalledWith("live/interactions", {
      op: "control",
      roomId: room,
      action: "unblock",
      targetId: blockedId,
    });
  });

  it("turns comments off and on with one round switch", async () => {
    render(<RoomSettings {...base} isHost onAir />);
    const comments = screen.getByRole("button", { name: "Comments" });
    expect(comments).toHaveAttribute("aria-pressed", "true");
    await act(async () => {
      fireEvent.click(comments);
    });
    expect(api).toHaveBeenCalledWith("live/interactions", {
      op: "control",
      roomId: room,
      action: "comments",
      enabled: false,
    });
    expect(comments).toHaveAttribute("aria-pressed", "false");
    expect(comments.className).toContain("is-off");
  });

  it("guest on the mic: emojis, picture, games and Leave seat only", () => {
    const { container } = render(
      <RoomSettings
        {...base}
        isHost={false}
        onAir
        seatOnly
        onReact={() => {}}
        onDice={() => {}}
        onKonkan={() => {}}
        onLeaveSeat={() => Promise.resolve()}
      />,
    );
    const list = container.firstElementChild as HTMLElement;
    expect(list.querySelectorAll(".kt-react-pick button")).toHaveLength(15);
    expect(labels(list)).toEqual([
      "Camera",
      "Flip",
      "Mic",
      "Background",
      "Dice",
      "Konkan",
      "Leave seat",
    ]);
  });

  it("LIVE admin off the mic: no emojis, only the room switches", () => {
    publishStage(room, { ready: false, mic: false, camera: false, micLocked: false });
    const { container } = render(<RoomSettings {...base} isHost={false} onAir={false} />);
    const list = container.firstElementChild as HTMLElement;
    expect(list.querySelector(".kt-react-pick")).toBeNull();
    expect(labels(list)).toEqual(["Comments", "Viewers", "Unblock"]);
  });
});
