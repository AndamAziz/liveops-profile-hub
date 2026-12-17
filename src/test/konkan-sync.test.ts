import { QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.fn();
vi.mock("@/lib/community-queries", async (orig) => ({
  ...(await orig<typeof import("@/lib/community-queries")>()),
  authenticatedApi: (...args: unknown[]) => api(...args),
}));

import { BUSY_MESSAGE } from "@/lib/community-queries";
import { konkanRequest, newerKonkan } from "@/lib/konkan-sync";

const answer = (version: number, id = "g1", serverTime = `t${version}`) => ({
  serverTime,
  game: { id, version, view: { phase: version % 2 ? "play" : "draw" } },
});

describe("Konkan answers only move forward", () => {
  it("keeps the newer table when an older answer of the same game comes back late", () => {
    const kept = newerKonkan(answer(5), answer(4, "g1", "late")) as ReturnType<typeof answer>;
    expect(kept.game.version).toBe(5);
    expect(kept.serverTime).toBe("late");
  });
  it("takes newer and equal answers, another game and no game", () => {
    expect((newerKonkan(answer(4), answer(5)) as ReturnType<typeof answer>).game.version).toBe(5);
    expect(
      (newerKonkan(answer(5), answer(5, "g1", "x")) as { serverTime: string }).serverTime,
    ).toBe("x");
    expect((newerKonkan(answer(9), answer(1, "g2")) as ReturnType<typeof answer>).game.id).toBe(
      "g2",
    );
    expect((newerKonkan(answer(9), { serverTime: "x", game: null }) as { game: null }).game).toBe(
      null,
    );
  });
  it("a poll that left before a draw and lands after it never takes the drawn tile back", async () => {
    const qc = new QueryClient();
    let land: (v: unknown) => void = () => {};
    const options = {
      queryKey: ["konkan", "r1"],
      queryFn: () => new Promise((resolve) => (land = resolve)),
      structuralSharing: newerKonkan,
    };
    const poll = qc.fetchQuery(options);
    qc.setQueryData(options.queryKey, answer(5)); // the draw's own answer
    land(answer(4)); // the older poll comes back afterwards
    await poll;
    expect((qc.getQueryData(options.queryKey) as ReturnType<typeof answer>).game.version).toBe(5);
  });
});

describe("Konkan requests never hang", () => {
  beforeEach(() => {
    api.mockReset();
  });
  it("gives up after its time with the busy message and stops the fetch", async () => {
    let seen: AbortSignal | undefined;
    api.mockImplementation((_p: string, _b: unknown, init: { signal: AbortSignal }) => {
      seen = init.signal;
      return new Promise(() => {});
    });
    await expect(konkanRequest({ op: "konkan", action: "draw" }, 30)).rejects.toThrow(BUSY_MESSAGE);
    expect(seen?.aborted).toBe(true);
  });
  it("answers normally when the server does", async () => {
    api.mockResolvedValue({ serverTime: "t", game: null });
    await expect(konkanRequest({ op: "konkan", action: "state" }, 1000)).resolves.toEqual({
      serverTime: "t",
      game: null,
    });
  });
});
