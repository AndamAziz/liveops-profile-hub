import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, waitFor } from "@testing-library/react";
import { writeFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.fn();
vi.mock("@/lib/community-queries", async (orig) => ({
  ...(await orig<typeof import("@/lib/community-queries")>()),
  authenticatedApi: (...args: unknown[]) => api(...args),
}));
vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-router")>()),
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));

import { KonkanCrowns, KonkanLayer, type KonkanGame } from "@/components/kt/konkan";
import { konkanXpFor } from "@/lib/konkan";

const hand = [0, 1, 2, 13, 14, 15, 26, 27, 39, 40, 41, 104, 5, 43];
type Meld = { id: number; owner: string; cards: number[] };
const manyMelds: Meld[] = [
  [0, 13, 26],
  [50, 51, 39],
  [29, 30, 31, 32],
  [15, 28, 41],
  [7, 8, 9],
  [23, 24, 25],
  [6, 19, 45],
].map((cards, i) => ({ id: i + 1, owner: i % 2 ? "me" : "b", cards: cards.map((c) => c + 52) }));
function game(
  phase: "draw" | "play",
  melds: Meld[] = [{ id: 1, owner: "b", cards: [48, 49, 50] }],
): KonkanGame {
  return {
    id: "g1",
    status: "playing",
    version: 3,
    createdBy: "me",
    hostId: "me",
    lobbyPlayers: ["me", "b"],
    lobbyEndsAt: null,
    turnEndsAt: new Date(Date.now() + 20000).toISOString(),
    nextAt: null,
    winners: [],
    people: { me: { name: "Saman", avatar: null }, b: { name: "Farhad", avatar: null } },
    view: {
      round: 1,
      rounds: [],
      turn: "me",
      phase,
      cap: 44,
      joker: 43,
      stock: 63,
      discardTop: 10,
      discardBy: "b",
      reshuffles: 0,
      teamTotals: null,
      need: 81,
      discardCount: 1,
      melds,
      players: [
        {
          id: "me",
          cards: 14,
          opened: false,
          openValue: null,
          total: 0,
          out: false,
          misses: 0,
          team: null,
        },
        {
          id: "b",
          cards: 11,
          opened: true,
          openValue: 81,
          total: 0,
          out: false,
          misses: 0,
          team: null,
        },
      ],
      hand,
      took: null,
      acted: false,
    },
  };
}

function setup(phase: "draw" | "play", melds?: Meld[], patch?: (g: KonkanGame) => void) {
  const g = game(phase, melds);
  patch?.(g);
  api.mockImplementation((_p: string, body: { action: string }) =>
    Promise.resolve({ serverTime: new Date().toISOString(), game: g, body }),
  );
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <KonkanLayer roomId="r1" selfId="me" canPlay onWin={() => {}} />
    </QueryClientProvider>,
  );
}
const sent = () => api.mock.calls.map((c) => (c[1] as { action: string }).action);

function watcher() {
  const g = game("draw", manyMelds);
  g.view = { ...g.view!, hand: null, hands: { me: hand, b: [7, 8, 9] } };
  api.mockImplementation(() => Promise.resolve({ serverTime: new Date().toISOString(), game: g }));
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <KonkanLayer roomId="r1" selfId="viewer" canPlay={false} onWin={() => {}} />
    </QueryClientProvider>,
  );
}

describe("Konkan table", () => {
  beforeEach(() => {
    api.mockReset();
    sessionStorage.clear();
  });

  it("shows the whole hand on a two-row rack with free places", async () => {
    const { container } = setup("draw");
    await waitFor(() => expect(container.querySelectorAll(".kt-kk-slot").length).toBe(20));
    expect(container.querySelectorAll(".kt-kk-hand [data-card]").length).toBe(hand.length);
    if (process.env["KK_SHOT"]) writeFileSync(process.env["KK_SHOT"], document.body.innerHTML);
  });

  it("the number on the pile shows every tile in the pool, newest first, and never takes one", async () => {
    const { container } = setup("draw", undefined, (g) => {
      g.view = {
        ...g.view!,
        discardCount: 3,
        pool: [
          { card: 5, by: "b" },
          { card: 30, by: "me" },
          { card: 10, by: "b" },
        ],
      };
    });
    await waitFor(() => expect(container.querySelector(".kt-kk-poolbtn")?.textContent).toBe("3"));
    fireEvent.click(container.querySelector(".kt-kk-poolbtn")!);
    const tiles = container.querySelectorAll(".kt-kk-pool li");
    expect(tiles.length).toBe(3);
    expect(tiles[0]!.classList.contains("is-top")).toBe(true);
    expect(tiles[0]!.querySelector(".kt-kk-card")?.textContent).toContain("11");
    expect(sent()).not.toContain("take");
    fireEvent.click(container.querySelector(".kt-kk-pool header button")!);
    expect(container.querySelector(".kt-kk-pool")).toBeNull();
  });

  it("draws from the deck in the middle with one tap", async () => {
    const { container } = setup("draw");
    await waitFor(() => expect(container.querySelector(".kt-kk-pile.is-go")).toBeTruthy());
    fireEvent.click(container.querySelector(".kt-kk-pile")!);
    await waitFor(() => expect(sent()).toContain("draw"));
  });

  it("throws the chosen tile with a tap on the pile", async () => {
    const { container } = setup("play");
    await waitFor(() =>
      expect(container.querySelector(".kt-kk-hand [data-card='5']")).toBeTruthy(),
    );
    fireEvent.click(container.querySelector(".kt-kk-hand [data-card='5']")!);
    fireEvent.click(container.querySelector("[data-drop='discard']")!);
    await waitFor(() =>
      expect(api.mock.calls.some((c) => c[1].action === "discard" && c[1].card === 5)).toBe(true),
    );
  });

  it("throws a tile with a double tap when it is time to throw", async () => {
    const { container } = setup("play");
    const tile = () => container.querySelector(".kt-kk-hand [data-card='5']")!;
    await waitFor(() => expect(tile()).toBeTruthy());
    fireEvent.click(tile());
    expect(sent()).not.toContain("discard");
    fireEvent.click(tile());
    await waitFor(() =>
      expect(api.mock.calls.some((c) => c[1].action === "discard" && c[1].card === 5)).toBe(true),
    );
  });

  it("a double tap before drawing only chooses and lets go, it never throws", async () => {
    const { container } = setup("draw");
    const tile = () => container.querySelector(".kt-kk-hand [data-card='5']")!;
    await waitFor(() => expect(tile()).toBeTruthy());
    fireEvent.click(tile());
    fireEvent.click(tile());
    await new Promise((r) => setTimeout(r, 30));
    expect(sent()).not.toContain("discard");
    expect(tile().classList.contains("is-sel")).toBe(false);
  });

  it("each team sits together on its own side of the table, with its groups on its half", async () => {
    const teamMelds: Meld[] = [
      { id: 1, owner: "me", cards: [0, 1, 2] },
      { id: 2, owner: "b", cards: [17, 18, 19] },
      { id: 3, owner: "c", cards: [30, 31, 32] },
    ];
    const { container, findByText } = setup("play", teamMelds, (g) => {
      g.people = {
        me: { name: "Saman", avatar: null },
        b: { name: "Farhad", avatar: null },
        c: { name: "Dilan", avatar: null },
        d: { name: "Rezan", avatar: null },
      };
      const base = g.view!.players[0]!;
      g.view = {
        ...g.view!,
        teamTotals: [0, 0],
        players: ["me", "b", "c", "d"].map((id, i) => ({
          ...base,
          id,
          cards: 14,
          opened: id !== "me",
          team: i % 2,
        })),
      };
    });
    await findByText("Rezan");
    const names = (side: string) =>
      [...container.querySelectorAll(`.kt-kk-side.${side} .kt-kk-pname`)].map((e) => e.textContent);
    expect(names("is-a")).toEqual(["Saman", "Dilan"]);
    expect(names("is-b")).toEqual(["Farhad", "Rezan"]);
    expect(container.querySelector(".kt-kk-side.is-a .kt-kk-side-tag")?.textContent).toBe("Team 1");
    expect(container.querySelector(".kt-kk-side.is-b .kt-kk-side-tag")?.textContent).toBe("Team 2");
    expect(container.querySelectorAll(".kt-kk-half.is-a .kt-kk-meld").length).toBe(2);
    expect(container.querySelectorAll(".kt-kk-half.is-b .kt-kk-meld").length).toBe(1);
    if (process.env["KK_SHOT6"]) writeFileSync(process.env["KK_SHOT6"], document.body.innerHTML);
  });

  it("playing alone, the seats take turns between the two sides", async () => {
    const { container, findByText } = setup("draw", undefined, (g) => {
      g.people = {
        me: { name: "Saman", avatar: null },
        b: { name: "Farhad", avatar: null },
        c: { name: "Dilan", avatar: null },
      };
      const base = g.view!.players[0]!;
      g.view = {
        ...g.view!,
        players: ["me", "b", "c"].map((id) => ({ ...base, id })),
      };
    });
    await findByText("Dilan");
    expect(container.querySelectorAll(".kt-kk-side.is-a .kt-kk-player").length).toBe(2);
    expect(container.querySelectorAll(".kt-kk-side.is-b .kt-kk-player").length).toBe(1);
    expect(container.querySelector(".kt-kk-side-tag")).toBeNull();
  });

  it("finds the groups in the hand and shows Lay down above the rack", async () => {
    const { container, findByText } = setup("play");
    fireEvent.click(await findByText("Find groups"));
    await waitFor(() =>
      expect(container.querySelectorAll(".kt-kk-group").length).toBeGreaterThan(0),
    );
    const lay = (await findByText(/Lay down/)).closest("button")!;
    const mine = container.querySelector(".kt-kk-mine")!;
    const kids = [...mine.children].map((e) => e.className);
    expect(kids.indexOf("kt-kk-actions")).toBeGreaterThan(-1);
    expect(lay).toBeTruthy();
    if (process.env["KK_SHOT3"]) writeFileSync(process.env["KK_SHOT3"], document.body.innerHTML);
  });

  it("counts the groups in the hand, marks their tiles and lays them down with one tap", async () => {
    const { container, findByText } = setup("play", undefined, (g) => {
      g.view = { ...g.view!, need: 61 };
    });
    await waitFor(() => expect(container.querySelector(".kt-kk-meter.is-ok")).toBeTruthy());
    expect(container.querySelector(".kt-kk-meter b")!.textContent).toBe("63/61");
    expect(container.querySelectorAll(".kt-kk-hand .is-hint").length).toBe(12);
    if (process.env["KK_SHOT4"]) writeFileSync(process.env["KK_SHOT4"], document.body.innerHTML);
    fireEvent.click(await findByText("Lay down · 63"));
    await waitFor(() => {
      const lay = api.mock.calls.find((c) => c[1].action === "lay");
      expect(lay?.[1].melds).toHaveLength(4);
    });
  });

  it("shows how far the groups are from the first lay down", async () => {
    const { container, findByText } = setup("play");
    await waitFor(() => expect(container.querySelector(".kt-kk-meter")).toBeTruthy());
    expect(container.querySelector(".kt-kk-meter.is-ok")).toBeNull();
    expect(container.querySelector(".kt-kk-meter b")!.textContent).toBe("63/81");
    expect(await findByText("Your groups are worth 63, you need 81. Throw one tile")).toBeTruthy();
  });

  it("after opening, adds fitting tiles to the table with one tap", async () => {
    const { findByText } = setup("play", [{ id: 7, owner: "b", cards: [6, 7, 8] }], (g) => {
      g.view = {
        ...g.view!,
        players: g.view!.players.map((p) => (p.id === "me" ? { ...p, opened: true } : p)),
      };
    });
    fireEvent.click(await findByText(/Add to table/));
    await waitFor(() =>
      expect(api.mock.calls.some((c) => c[1].action === "add" && c[1].meld === 7)).toBe(true),
    );
  });

  it("a player who went out can come back while the game is on", async () => {
    const { findByText } = setup("draw", undefined, (g) => {
      g.view = {
        ...g.view!,
        turn: "b",
        hand: null,
        hands: null,
        rejoin: true,
        players: g.view!.players.map((p) => (p.id === "me" ? { ...p, out: true } : p)),
      };
    });
    expect(await findByText("You're out of the game")).toBeTruthy();
    fireEvent.click(await findByText("Come back to the game"));
    await waitFor(() => expect(sent()).toContain("rejoin"));
  });

  it("shows every group on the table with who laid it", async () => {
    const { container } = setup("play", manyMelds);
    await waitFor(() => expect(container.querySelectorAll(".kt-kk-meld").length).toBe(7));
    expect(container.querySelectorAll(".kt-kk-meld .kt-kk-meld-who").length).toBe(7);
    if (process.env["KK_SHOT4"]) writeFileSync(process.env["KK_SHOT4"], document.body.innerHTML);
  });

  it("people watching tap a player to see their tiles, and read the rules", async () => {
    const { container, findByText, getByLabelText } = watcher();
    fireEvent.click(await findByText("Konkan"));
    const farhad = await findByText("Farhad");
    expect(container.querySelector(".kt-kk-watchhint")).toBeTruthy();
    fireEvent.click(farhad.closest(".kt-kk-player")!);
    await waitFor(() => expect(container.querySelectorAll(".is-watch .kt-kk-card").length).toBe(3));
    if (process.env["KK_SHOT2"]) writeFileSync(process.env["KK_SHOT2"], document.body.innerHTML);
    fireEvent.click(getByLabelText("How to play"));
    expect(container.querySelectorAll(".kt-kk-rules li").length).toBe(9);
  });

  it("a finished game crowns the winner on their stage tile and names who lost in the chat", async () => {
    const g = game("draw");
    g.status = "finished";
    g.winners = ["b"];
    g.awards = [
      { user: "b", xp: 50, from: 1, to: 2 },
      { user: "me", xp: 10, from: 1, to: 1 },
    ];
    api.mockImplementation(() =>
      Promise.resolve({ serverTime: new Date().toISOString(), game: g }),
    );
    const rect = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: 200,
      height: 200,
      right: 200,
      bottom: 200,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect);
    const onWin = vi.fn();
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <div className="kt-room">
          <div className="kt-tile" data-member="b" />
          <KonkanCrowns roomId="r1" hostId="me" />
          <KonkanLayer roomId="r1" selfId="viewer" canPlay={false} onWin={onWin} />
        </div>
      </QueryClientProvider>,
    );
    await waitFor(() => expect(container.querySelector(".kt-kk-wincrown")).toBeTruthy());
    expect(container.querySelector(".kt-kk-wincrown-xp")?.textContent).toBe("+50 XP");
    await waitFor(() => expect(onWin).toHaveBeenCalledTimes(1));
    rect.mockRestore();
  });

  it("each Konkan level needs more XP than the one before", () => {
    const steps = Array.from({ length: 29 }, (_, i) => konkanXpFor(i + 2) - konkanXpFor(i + 1));
    expect(steps[0]).toBe(50);
    steps.slice(1).forEach((s, i) => expect(s).toBeGreaterThan(steps[i]!));
  });

  it("shows the round results with fixed pictures, the round's points and a crown for its winner", async () => {
    const g = game("draw");
    g.status = "between";
    g.nextAt = new Date(Date.now() + 5000).toISOString();
    g.view = {
      ...g.view!,
      round: 3,
      rounds: [{ round: 3, winner: "b", penalties: { b: 0, me: 100 } }],
      players: g.view!.players.map((p) => ({ ...p, total: p.id === "me" ? 100 : 120 })),
    };
    g.people = {
      me: { name: "Saman", avatar: "/a.png" },
      b: { name: "A very long player name here", avatar: "/a.png" },
    };
    api.mockImplementation(() =>
      Promise.resolve({ serverTime: new Date().toISOString(), game: g }),
    );
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <KonkanLayer roomId="r1" selfId="me" canPlay onWin={() => {}} />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(container.querySelectorAll(".kt-kk-score li").length).toBe(2));
    const top = container.querySelector(".kt-kk-score li.is-top")!;
    expect(top.querySelector(".kt-kk-score-crown")).toBeTruthy();
    expect(top.querySelector(".kt-kk-score-add")?.textContent).toBe("+0");
    expect(container.querySelector(".kt-kk-score-add.is-pen")?.textContent).toBe("+100");
    if (process.env["KK_SHOT5"]) writeFileSync(process.env["KK_SHOT5"], document.body.innerHTML);
  });

  it("names a Konkan finish in the round results and says what it costs", async () => {
    const g = game("draw");
    g.status = "between";
    g.nextAt = new Date(Date.now() + 5000).toISOString();
    g.view = {
      ...g.view!,
      round: 2,
      rounds: [{ round: 2, winner: "b", konkan: true, penalties: { b: 0, me: 200 } }],
    };
    api.mockImplementation(() =>
      Promise.resolve({ serverTime: new Date().toISOString(), game: g }),
    );
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <KonkanLayer roomId="r1" selfId="me" canPlay onWin={() => {}} />
      </QueryClientProvider>,
    );
    await waitFor(() =>
      expect(container.querySelector(".kt-kk-round-title")?.textContent).toBe(
        "Farhad won round 2 with a Konkan!",
      ),
    );
    expect(container.querySelector(".kt-kk-konkan-note")?.textContent).toContain("200");
    expect(container.querySelector(".kt-kk-score-add.is-pen")?.textContent).toBe("+200");
    if (process.env["KK_SHOT6"]) writeFileSync(process.env["KK_SHOT6"], document.body.innerHTML);
  });

  it("tells a player holding a Konkan to lay it down", async () => {
    // Black 1–10, four 7s and one more tile (the joker this round is blue 5).
    const konkan = [27, 58, 19, 32, 45, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    const { container } = setup("play", undefined, (g) => {
      g.view = { ...g.view!, hand: konkan };
    });
    await waitFor(() =>
      expect(container.querySelector(".kt-kk-turnhint")?.textContent).toBe(
        "You have a Konkan! Tap the green button",
      ),
    );
  });
});

/** Tile id from number (1–13), colour (0 black, 1 red, 2 yellow, 3 blue) and copy (0/1). */
const tile = (rank: number, suit: number, deck = 0) => deck * 52 + suit * 13 + rank - 1;
/** A press that starts at `from`, moves to `to` and lets go there, over `under`. */
function press(el: Element, from: [number, number], to: [number, number], under: Element | null) {
  const spot = vi.fn(() => under);
  const before = document.elementFromPoint;
  document.elementFromPoint = spot;
  const at = ([x, y]: [number, number]) => ({ bubbles: true, clientX: x, clientY: y, button: 0 });
  act(() => {
    el.dispatchEvent(new MouseEvent("pointerdown", at(from)));
    window.dispatchEvent(new MouseEvent("pointermove", at(to)));
    window.dispatchEvent(new MouseEvent("pointerup", at(to)));
  });
  document.elementFromPoint = before;
}
const opened = (g: KonkanGame) => {
  g.view = {
    ...g.view!,
    players: g.view!.players.map((p) => (p.id === "me" ? { ...p, opened: true } : p)),
  };
};

describe("Konkan table: drawing and the joker", () => {
  beforeEach(() => {
    api.mockReset();
    sessionStorage.clear();
  });

  it("a tap on the deck that slips a little still draws (it used to do nothing)", async () => {
    const { container } = setup("draw");
    await waitFor(() => expect(container.querySelector(".kt-kk-pile.is-go")).toBeTruthy());
    const deck = container.querySelector(".kt-kk-pile.is-deck")!;
    press(deck, [100, 100], [104, 118], document.body);
    await waitFor(() => expect(sent().filter((a) => a === "draw")).toHaveLength(1));
  });

  it("the deck dragged onto the rack draws into that place; dragged away it does nothing", async () => {
    const { container } = setup("draw");
    await waitFor(() => expect(container.querySelector(".kt-kk-pile.is-go")).toBeTruthy());
    const deck = container.querySelector(".kt-kk-pile.is-deck")!;
    press(deck, [100, 100], [300, 400], document.body);
    await new Promise((r) => setTimeout(r, 30));
    expect(sent()).not.toContain("draw");
    press(deck, [100, 100], [120, 300], container.querySelector(".kt-kk-hand [data-slot='19']"));
    await waitFor(() => expect(sent()).toContain("draw"));
  });

  it("the real tile on a group with a joker takes the joker back instead of being added", async () => {
    const set3 = [tile(7, 0), tile(7, 1), 95]; // 95: the second copy of this round's joker
    const { container } = setup("play", [{ id: 9, owner: "b", cards: set3 }], (g) => {
      opened(g);
      g.view = { ...g.view!, hand: [tile(7, 2), 0, 1, 2, 104, 5] };
    });
    await waitFor(() =>
      expect(container.querySelector(".kt-kk-hand [data-card='32']")).toBeTruthy(),
    );
    fireEvent.click(container.querySelector(".kt-kk-hand [data-card='32']")!);
    fireEvent.click(container.querySelector(".kt-kk-meld")!);
    await waitFor(() =>
      expect(
        api.mock.calls.some((c) => c[1].action === "swap" && c[1].meld === 9 && c[1].card === 32),
      ).toBe(true),
    );
    expect(sent()).not.toContain("add");
  });

  it("with only that tile and one more left, it is added so the player can go out", async () => {
    const set3 = [tile(7, 0), tile(7, 1), 95];
    const { container } = setup("play", [{ id: 9, owner: "b", cards: set3 }], (g) => {
      opened(g);
      g.view = { ...g.view!, hand: [tile(7, 2), 5] };
    });
    await waitFor(() =>
      expect(container.querySelector(".kt-kk-hand [data-card='32']")).toBeTruthy(),
    );
    fireEvent.click(container.querySelector(".kt-kk-hand [data-card='32']")!);
    fireEvent.click(container.querySelector(".kt-kk-meld")!);
    await waitFor(() => expect(sent()).toContain("add"));
    expect(sent()).not.toContain("swap");
  });

  it("tells the player they can take a joker, and Add to table never buries it", async () => {
    const set3 = [tile(7, 0), tile(7, 1), 95];
    const { findByText, queryByText } = setup("play", [{ id: 9, owner: "b", cards: set3 }], (g) => {
      opened(g);
      g.view = { ...g.view!, hand: [tile(7, 2), 0, 1, 104, 5] };
    });
    expect(await findByText("You can take a joker: put your glowing tile on it")).toBeTruthy();
    expect(queryByText(/Add to table/)).toBeNull();
  });

  it("two quick taps on a joker never throw it", async () => {
    const { container } = setup("play");
    const joker = () => container.querySelector(".kt-kk-hand [data-card='43']")!;
    await waitFor(() => expect(joker()).toBeTruthy());
    fireEvent.click(joker());
    fireEvent.click(joker());
    await new Promise((r) => setTimeout(r, 30));
    expect(sent()).not.toContain("discard");
  });

  it("a joker on the table shows the tile it stands for; a sun tile is only its number", async () => {
    // This round's joker is blue 5 (ids 43 and 95); the sun tiles (104, 105) are blue 5 too.
    const melds = [
      { id: 9, owner: "b", cards: [tile(6, 1), 95, tile(8, 1)] },
      { id: 8, owner: "b", cards: [tile(12, 1), tile(12, 2), 43] },
    ];
    const { container } = setup("play", melds, (g) => {
      g.view = { ...g.view!, hand: [0, 1, 2, 104, 5] };
    });
    const joker = (id: number) =>
      container.querySelector(`[data-meld='${id}'] .kt-kk-card.is-wild`)!;
    await waitFor(() => expect(joker(9)).toBeTruthy());
    // Red 6, joker, red 8: the joker reads red 7 (it used to read its own 5), with a small sun.
    expect(joker(9).querySelector("b")!.textContent).toBe("7");
    expect(joker(9).className).toMatch(/is-placed/);
    expect(joker(9).className).toMatch(/is-c-red/);
    expect(joker(9).querySelector(".kt-kk-wild")).toBeTruthy();
    // In a set of 12s it reads 12 with the two colours still missing (black, blue).
    expect(joker(8).querySelector("b")!.textContent).toBe("12");
    expect(joker(8).querySelectorAll(".kt-kk-dots i")).toHaveLength(2);
    // The sun tile in the hand is a plain blue 5 with a small sun, not a joker.
    const sun = container.querySelector(".kt-kk-hand [data-card='104']")!;
    expect(sun.className).toMatch(/is-sun/);
    expect(sun.className).not.toMatch(/is-wild|is-joker/);
    expect(sun.querySelector("b")!.textContent).toBe("5");
    // The joker box shows the free joker: the gold tile with the big sun.
    expect(container.querySelector(".kt-kk-jokerbox .kt-kk-card.is-joker.is-wild")).toBeTruthy();
  });

  it("a tile dragged onto a group takes the joker it shows", async () => {
    const set3 = [tile(7, 0), tile(7, 1), 95];
    const { container } = setup("play", [{ id: 9, owner: "b", cards: set3 }], (g) => {
      opened(g);
      g.view = { ...g.view!, hand: [tile(7, 2), 0, 1, 2, 104, 5] };
    });
    const mine = () => container.querySelector(".kt-kk-hand [data-card='32']")!;
    await waitFor(() => expect(mine()).toBeTruthy());
    // On the player's turn the tile and the joker it takes wear a gold ring.
    expect(mine().className).toMatch(/is-glow/);
    expect(container.querySelector("[data-meld='9'] [class*='is-wild']")!.className).toMatch(
      /is-glow/,
    );
    press(mine(), [100, 500], [100, 200], container.querySelector("[data-meld='9'] .kt-kk-card"));
    await waitFor(() =>
      expect(
        api.mock.calls.some((c) => c[1].action === "swap" && c[1].meld === 9 && c[1].card === 32),
      ).toBe(true),
    );
  });

  it("a tap on a joker picks the tile that takes it, a second tap takes it", async () => {
    const set3 = [tile(7, 0), tile(7, 1), 95];
    const { container, findByText } = setup("play", [{ id: 9, owner: "b", cards: set3 }], (g) => {
      opened(g);
      g.view = { ...g.view!, hand: [tile(7, 2), 0, 1, 2, 104, 5] };
    });
    await waitFor(() => expect(container.querySelector("[data-meld='9']")).toBeTruthy());
    fireEvent.click(container.querySelector("[data-meld='9']")!);
    await waitFor(() =>
      expect(container.querySelector(".kt-kk-hand [data-card='32']")!.className).toMatch(/is-sel/),
    );
    expect(await findByText("Now tap the joker on the table to take it")).toBeTruthy();
    expect(sent()).not.toContain("swap");
    fireEvent.click(container.querySelector("[data-meld='9']")!);
    await waitFor(() => expect(sent()).toContain("swap"));
  });

  it("says why a joker can't be taken: not opened yet, or no tile for it", async () => {
    const set3 = [tile(7, 0), tile(7, 1), 95];
    const first = setup("play", [{ id: 9, owner: "b", cards: set3 }], (g) => {
      g.view = { ...g.view!, hand: [tile(7, 2), 0, 1, 2, 104, 5] };
    });
    await waitFor(() => expect(first.container.querySelector("[data-meld='9']")).toBeTruthy());
    fireEvent.click(first.container.querySelector("[data-meld='9']")!);
    expect(await first.findByText("Open first, then you can take a joker")).toBeTruthy();
    first.unmount();
    const second = setup("play", [{ id: 9, owner: "b", cards: set3 }], (g) => {
      opened(g);
      g.view = { ...g.view!, hand: [0, 1, 2, 104, 5] };
    });
    await waitFor(() => expect(second.container.querySelector("[data-meld='9']")).toBeTruthy());
    fireEvent.click(second.container.querySelector("[data-meld='9']")!);
    expect(await second.findByText("You don't have the tile this joker stands for")).toBeTruthy();
    expect(sent()).not.toContain("swap");
  });

  it("a sun tile used as a joker says it is only its number", async () => {
    const { container, findByText } = setup("play", undefined, (g) => {
      g.view = { ...g.view!, hand: [tile(7, 0), tile(7, 1), 104, 1, 2, 5] };
    });
    await waitFor(() =>
      expect(container.querySelector(".kt-kk-hand [data-card='104']")).toBeTruthy(),
    );
    for (const id of [tile(7, 0), tile(7, 1), 104])
      fireEvent.click(container.querySelector(`.kt-kk-hand [data-card='${id}']`)!);
    fireEvent.click(await findByText("Not a group"));
    expect(
      await findByText("The sun tile is only the number it shows: the gold tile is the joker"),
    ).toBeTruthy();
  });

  it("two jokers in three tiles say why they make no group", async () => {
    const { container, findByText } = setup("play", undefined, (g) => {
      g.view = { ...g.view!, hand: [0, 43, 95, 1, 2, 104] };
    });
    await waitFor(() =>
      expect(container.querySelector(".kt-kk-hand [data-card='95']")).toBeTruthy(),
    );
    for (const id of [0, 43, 95])
      fireEvent.click(container.querySelector(`.kt-kk-hand [data-card='${id}']`)!);
    fireEvent.click(await findByText("Not a group"));
    expect(await findByText("A group of three can hold only one joker")).toBeTruthy();
  });
});
