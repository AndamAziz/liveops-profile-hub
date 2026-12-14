import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAway } from "@/hooks/use-away";

let state: DocumentVisibilityState = "visible";
let coarse = true;
function setVisibility(v: DocumentVisibilityState) {
  state = v;
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

describe("useAway", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    state = "visible";
    coarse = true;
    vi.spyOn(document, "visibilityState", "get").mockImplementation(() => state);
    window.matchMedia = ((q: string) => ({
      matches: q.includes("coarse") ? coarse : false,
      media: q,
      addEventListener() {},
      removeEventListener() {},
    })) as unknown as typeof window.matchMedia;
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("is away only after the page stays hidden past the grace", () => {
    const { result } = renderHook(() => useAway(15000));
    expect(result.current).toBe(false);
    setVisibility("hidden");
    act(() => void vi.advanceTimersByTime(14000));
    expect(result.current).toBe(false);
    act(() => void vi.advanceTimersByTime(1500));
    expect(result.current).toBe(true);
    setVisibility("visible");
    expect(result.current).toBe(false);
  });

  it("a quick app switch (picture picker) never counts as away", () => {
    const { result } = renderHook(() => useAway(60000));
    setVisibility("hidden");
    act(() => void vi.advanceTimersByTime(30000));
    setVisibility("visible");
    act(() => void vi.advanceTimersByTime(60000));
    expect(result.current).toBe(false);
  });

  it("never turns away while the screen is being shared, and counts again after", () => {
    const { result, rerender } = renderHook(({ hold }) => useAway(60000, hold), {
      initialProps: { hold: true },
    });
    setVisibility("hidden");
    act(() => void vi.advanceTimersByTime(10 * 60000));
    expect(result.current).toBe(false);
    rerender({ hold: false });
    act(() => void vi.advanceTimersByTime(59000));
    expect(result.current).toBe(false);
    act(() => void vi.advanceTimersByTime(2000));
    expect(result.current).toBe(true);
  });

  it("never turns away on a computer (another tab keeps the LIVE and the mic going)", () => {
    coarse = false;
    const { result } = renderHook(() => useAway(15000));
    setVisibility("hidden");
    act(() => void vi.advanceTimersByTime(120000));
    expect(result.current).toBe(false);
  });
});
