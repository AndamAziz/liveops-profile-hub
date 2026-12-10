import { describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { screenshotAllowed, useSecureScreen } from "@/lib/secure-screen";

describe("screen protection", () => {
  it("allows screenshots only on profiles (and admin tools)", () => {
    expect(screenshotAllowed("/profile/abc")).toBe(true);
    expect(screenshotAllowed("/admin/users")).toBe(true);
    for (const p of ["/room/1", "/home", "/live", "/video/9", "/discover", "/", "/profiles-x"]) {
      expect(screenshotAllowed(p)).toBe(false);
    }
  });

  it("keeps the block on until the last holder lets go", () => {
    const secure = vi.fn();
    (window as unknown as { KurdTikNative: unknown }).KurdTikNative = { secure };
    const page = renderHook(() => useSecureScreen(true));
    const story = renderHook(() => useSecureScreen(true));
    expect(secure.mock.calls).toEqual([[true]]);
    story.unmount();
    expect(secure.mock.calls).toEqual([[true]]);
    page.unmount();
    expect(secure.mock.calls).toEqual([[true], [false]]);
    delete (window as unknown as { KurdTikNative?: unknown }).KurdTikNative;
  });
});
