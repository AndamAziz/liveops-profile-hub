import { describe, expect, it } from "vitest";
import { createChatSender, retryableChatError } from "@/lib/chat-send";
import { BUSY_MESSAGE, OFFLINE_MESSAGE, RATE_MESSAGE } from "@/lib/community-queries";

/** A fake clock: waits move time forward instead of sleeping. */
function clock() {
  let t = 0;
  const waits: number[] = [];
  return {
    now: () => t,
    wait: async (ms: number) => {
      waits.push(ms);
      t += ms;
    },
    waits,
    tick: (ms: number) => {
      t += ms;
    },
  };
}

describe("LIVE comment sender", () => {
  it("knows which refusals pass by themselves", () => {
    expect(retryableChatError(new Error(RATE_MESSAGE))).toBe(true);
    expect(retryableChatError(new Error(BUSY_MESSAGE))).toBe(true);
    expect(retryableChatError(new Error(OFFLINE_MESSAGE))).toBe(true);
    expect(retryableChatError(new Error("Action not permitted"))).toBe(false);
    expect(retryableChatError("x")).toBe(false);
  });

  it("sends quick comments in order, spaced by the gap", async () => {
    const c = clock();
    const sent: { body: string; at: number }[] = [];
    const send = createChatSender(
      async (body) => {
        sent.push({ body, at: c.now() });
        c.tick(300);
        return { id: body };
      },
      { gap: 1100, wait: c.wait, now: c.now },
    );
    const results = await Promise.all([send("a", "k1"), send("b", "k2"), send("c", "k3")]);
    expect(results).toEqual([{ id: "a" }, { id: "b" }, { id: "c" }]);
    expect(sent.map((s) => s.body)).toEqual(["a", "b", "c"]);
    // Each one leaves at least the gap after the previous answer (300ms after it left).
    expect(sent[1]!.at - sent[0]!.at).toBeGreaterThanOrEqual(1400);
    expect(sent[2]!.at - sent[1]!.at).toBeGreaterThanOrEqual(1400);
  });

  it("retries a rate-limited comment with the same key until it is accepted", async () => {
    const c = clock();
    const keys: string[] = [];
    let refusals = 2;
    const send = createChatSender(
      async (_body, key) => {
        keys.push(key);
        if (refusals-- > 0) throw new Error(RATE_MESSAGE);
        return { id: "ok" };
      },
      { gap: 0, waits: [100, 200, 300], wait: c.wait, now: c.now },
    );
    await expect(send("hi", "same-key")).resolves.toEqual({ id: "ok" });
    expect(keys).toEqual(["same-key", "same-key", "same-key"]);
    expect(c.waits).toEqual([100, 200]);
  });

  it("gives up after the last wait and on final refusals, without blocking the next comment", async () => {
    const c = clock();
    const send = createChatSender(
      async (body) => {
        if (body === "busy") throw new Error(BUSY_MESSAGE);
        if (body === "muted") throw new Error("Action not permitted");
        return { id: body };
      },
      { gap: 0, waits: [10, 10], wait: c.wait, now: c.now },
    );
    const busy = send("busy", "k1");
    const muted = send("muted", "k2");
    const fine = send("fine", "k3");
    await expect(busy).rejects.toThrow(BUSY_MESSAGE);
    await expect(muted).rejects.toThrow("Action not permitted");
    await expect(fine).resolves.toEqual({ id: "fine" });
    expect(c.waits).toEqual([10, 10]);
  });
});
