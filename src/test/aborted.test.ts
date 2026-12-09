import { describe, expect, it } from "vitest";
import { isAbort } from "@/lib/aborted";

describe("isAbort", () => {
  it("spots a cancelled request, also as the cause of an h3 error", () => {
    const abort = new DOMException("This operation was aborted", "AbortError");
    expect(isAbort(abort)).toBe(true);
    expect(isAbort(new Error("HTTPError", { cause: abort }))).toBe(true);
  });
  it("leaves real failures alone", () => {
    expect(isAbort(new Error("boom"))).toBe(false);
    expect(isAbort(null)).toBe(false);
    expect(isAbort("AbortError")).toBe(false);
  });
});
