import { describe, expect, it, vi } from "vitest";
import { giftFailCount, giftRefusal, reportGiftFailure } from "@/lib/gift-failures";
import { pushMessage } from "@/lib/push-text";

describe("gift failures", () => {
  it("only reports refusals the app did not expect", () => {
    expect(giftRefusal("22023")).toBe("rejected"); // no coins, LIVE over, gift gone
    expect(giftRefusal("42501")).toBe("forbidden"); // banned, blocked, no access
    expect(giftRefusal("23514")).toBe("failed"); // a check that once stopped level 51
    expect(giftRefusal("PGRST202")).toBe("failed");
    expect(giftRefusal(undefined)).toBe("failed");
    expect(giftRefusal(null)).toBe("failed");
  });

  it("sends the failure to note_gift_failure without waiting", () => {
    const rpc = vi.fn(() => Promise.resolve({ data: null, error: null }));
    reportGiftFailure(
      { rpc },
      { code: "23514", message: "new row violates check constraint" },
      "user-1",
    );
    expect(rpc).toHaveBeenCalledWith("note_gift_failure", {
      _source: "refused",
      _step: "process_gift",
      _code: "23514",
      _message: "new row violates check constraint",
      _sender: "user-1",
    });
  });

  it("never throws, even when reporting fails", async () => {
    const rejected = { rpc: vi.fn(() => Promise.reject(new Error("network"))) };
    expect(() => reportGiftFailure(rejected, { code: null, message: null }, "u")).not.toThrow();
    const throwing = {
      rpc: vi.fn(() => {
        throw new Error("boom");
      }),
    };
    expect(() => reportGiftFailure(throwing, {}, "u")).not.toThrow();
    // Long messages are cut to the table's limits.
    const rpc = vi.fn(() => Promise.resolve({}));
    reportGiftFailure({ rpc }, { code: "XX000-LONGER", message: "x".repeat(900) }, "u");
    const args = (rpc.mock.calls[0] as unknown as [string, Record<string, string>])[1];
    expect(args["_code"]).toHaveLength(10);
    expect(args["_message"]).toHaveLength(500);
    await Promise.resolve();
  });

  it("reads the count from the owner's notification and says it in their language", () => {
    expect(giftFailCount("12 · process_gift · 23514")).toBe(12);
    expect(giftFailCount("")).toBeNull();
    const row = {
      id: "n1",
      kind: "gift_failing",
      title: "Gift sending has a problem",
      body: "12 · process_gift · 23514",
      actor_id: null,
      actor_name: null,
    };
    expect(pushMessage(row, "en")).toEqual({
      title: "Gift sending has a problem",
      body: "12 gifts failed in the last 10 minutes",
      url: "/notifications",
      tag: "gift_failing",
    });
    expect(pushMessage(row, "ckb")?.title).toBe("ناردنی گیفت کێشەی هەیە");
    expect(pushMessage(row, "ckb")?.body).toContain("12");
    expect(pushMessage(row, "ar")?.body).toContain("12");
  });
});
