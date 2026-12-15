import { afterEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { konkanCommand, KonkanReject } from "@/lib/konkan.server";
import { meldInfo, type Card } from "@/lib/konkan";

type Rec = Record<string, unknown>;
/** A tiny in-memory stand-in for the few Supabase calls the Konkan server makes. */
function fakeDb(host: string, seats: string[]) {
  const tables: Record<string, Rec[]> = {
    live_rooms: [{ id: "room", host_id: host, status: "live" }],
    live_seats: seats.map((u) => ({ room_id: "room", user_id: u, status: "active" })),
    konkan_games: [],
    konkan_stats: [],
    profiles: [host, ...seats].map((id) => ({
      id,
      display_name: id,
      username: id,
      avatar_url: null,
    })),
  };
  const rings: number[] = [];
  const from = (t: string) => {
    let rows = () => tables[t]!;
    const filters: ((r: Rec) => boolean)[] = [];
    let mode: "select" | "insert" | "update" = "select";
    let patch: Rec = {};
    let limit = Infinity;
    let desc = false;
    const run = () => {
      if (mode === "insert") {
        const open = ["lobby", "playing", "between"];
        if (
          open.includes(patch["status"] as string) &&
          tables[t]!.some(
            (r) => r["room_id"] === patch["room_id"] && open.includes(r["status"] as string),
          )
        )
          return { data: null, error: { code: "23505" } };
        tables[t]!.push({ created_at: new Date().toISOString(), ...structuredClone(patch) });
        return { data: [structuredClone(tables[t]!.at(-1)!)], error: null };
      }
      let list = rows().filter((r) => filters.every((f) => f(r)));
      if (mode === "update") {
        for (const r of list) Object.assign(r, structuredClone(patch));
      }
      if (desc) list = [...list].reverse();
      list = list.slice(0, limit);
      return { data: structuredClone(list), error: null };
    };
    const b = {
      select: () => b,
      insert: (p: Rec) => ((mode = "insert"), (patch = p), b),
      update: (p: Rec) => ((mode = "update"), (patch = p), b),
      eq: (k: string, v: unknown) => (filters.push((r) => r[k] === v), b),
      in: (k: string, v: unknown[]) => (filters.push((r) => v.includes(r[k])), b),
      order: (_k: string, o: { ascending: boolean }) => ((desc = !o.ascending), b),
      limit: (n: number) => ((limit = n), b),
      maybeSingle: async () => {
        const r = run();
        return { data: r.data?.[0] ?? null, error: r.error };
      },
      then: (res: (v: unknown) => void) => res(run()),
    };
    rows = () => tables[t]!;
    return b;
  };
  const db = {
    from,
    rpc: (name: string, args: Rec) => {
      if (name === "konkan_ring") rings.push(args["_version"] as number);
      if (name === "konkan_award") return Promise.resolve({ data: [], error: null });
      return Promise.resolve({ data: true, error: null });
    },
  } as unknown as SupabaseClient;
  return { db, tables, rings };
}

afterEach(() => vi.useRealTimers());

describe("konkan server", () => {
  it("lobby, start, turns, private hands, time-outs and a finished game", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-15T10:00:00Z") });
    const { db, rings } = fakeDb("host", ["g1", "g2"]);
    const go = (who: string, cmd: Parameters<typeof konkanCommand>[3]) =>
      konkanCommand(db, who, "room", cmd);

    await expect(go("viewer", { action: "create" })).rejects.toBeInstanceOf(KonkanReject);
    let r = await go("host", { action: "create" });
    expect(r.game?.status).toBe("lobby");
    r = await go("g1", { action: "join" });
    expect(r.game?.lobbyPlayers).toEqual(["host", "g1"]);
    await expect(go("g2", { action: "start" })).rejects.toThrow("not_allowed");
    r = await go("host", { action: "start" });
    expect(r.game?.status).toBe("playing");
    expect(r.game?.view?.hand).toHaveLength(15);
    const viewer = await go("viewer", { action: "state" });
    expect(viewer.game?.view?.hand).toBeNull();
    expect(viewer.game?.view?.players.map((p) => p.cards)).toEqual([15, 14]);

    // The host throws a card; g1 draws and throws.
    const first = r.game!.view!.hand![0]!;
    r = await go("host", { type: "discard", card: first });
    expect(r.game?.view?.turn).toBe("g1");
    await expect(go("host", { type: "draw" })).rejects.toThrow("not_your_turn");
    r = await go("g1", { type: "draw" });
    expect(r.game?.view?.hand).toHaveLength(15);
    r = await go("g1", { type: "discard", card: r.game!.view!.hand![3]! });
    expect(r.game?.view?.turn).toBe("host");

    // The host stops answering: three time-outs put them out and g1 wins.
    for (let k = 0; k < 3; k++) {
      vi.advanceTimersByTime(31000);
      r = await go("viewer", { action: "state" });
      if (r.game?.status === "finished") break;
      expect(r.game?.view?.turn).toBe("g1");
      r = await go("g1", { type: "draw" });
      r = await go("g1", { type: "discard", card: r.game!.view!.hand![0]! });
    }
    expect(r.game?.status).toBe("finished");
    expect(r.game?.winners).toEqual(["g1"]);
    expect(rings.length).toBeGreaterThan(6);
  });

  it("a player leaving the mic leaves the game", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-15T10:00:00Z") });
    const { db, tables } = fakeDb("host", ["g1", "g2"]);
    await konkanCommand(db, "g1", "room", { action: "create" });
    await konkanCommand(db, "g2", "room", { action: "join" });
    await konkanCommand(db, "host", "room", { action: "join" });
    vi.advanceTimersByTime(21000);
    let r = await konkanCommand(db, "viewer", "room", { action: "state" });
    expect(r.game?.status).toBe("playing");
    tables["live_seats"] = tables["live_seats"]!.filter((s) => s["user_id"] !== "g2");
    r = await konkanCommand(db, "viewer", "room", { action: "state" });
    expect(r.game?.view?.players.find((p) => p.id === "g2")?.out).toBe(true);
    expect(r.game?.status).toBe("playing");
  });

  it("a full lay down from a dealt hand is checked on the server", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-15T10:00:00Z") });
    const { db, tables } = fakeDb("host", ["g1"]);
    await konkanCommand(db, "host", "room", { action: "create" });
    await konkanCommand(db, "g1", "room", { action: "join" });
    await konkanCommand(db, "host", "room", { action: "start" });
    // Give the host a known hand.
    const c = (rank: number, suit: number) => suit * 13 + rank - 1;
    const game = tables["konkan_games"]![0]! as { state: { hands: Record<string, Card[]> } };
    game.state.hands["host"] = [
      c(10, 0),
      c(11, 0),
      c(12, 0),
      c(13, 0),
      c(9, 1),
      c(9, 2),
      c(9, 3),
      c(2, 2),
    ];
    const melds = [
      [c(10, 0), c(11, 0), c(12, 0), c(13, 0)],
      [c(9, 1), c(9, 2), c(9, 3)],
    ];
    expect(melds.every((m) => meldInfo(m))).toBe(true);
    await expect(
      konkanCommand(db, "host", "room", { type: "lay", melds: [melds[1]!] }),
    ).rejects.toThrow("open_51");
    let r = await konkanCommand(db, "host", "room", { type: "lay", melds });
    expect(r.game?.view?.melds).toHaveLength(2);
    r = await konkanCommand(db, "host", "room", { type: "discard", card: c(2, 2) });
    expect(r.game?.status).toBe("between");
    vi.advanceTimersByTime(8000);
    r = await konkanCommand(db, "g1", "room", { action: "state" });
    expect(r.game?.status).toBe("playing");
    expect(r.game?.view?.round).toBe(2);
    expect(r.game?.view?.hand).toHaveLength(15); // round 2 starts with g1
  });
});
