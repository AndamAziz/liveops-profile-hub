import { describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { SCREEN_PROTECTION, screenshotAllowed, useSecureScreen } from "@/lib/secure-screen";

describe("screen protection", () => {
  it("allows screenshots and screen recording on every page", () => {
    expect(SCREEN_PROTECTION).toBe(false);
    for (const p of ["/profile/abc", "/room/1", "/home", "/live", "/video/9", "/discover", "/"]) {
      expect(screenshotAllowed(p)).toBe(true);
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
