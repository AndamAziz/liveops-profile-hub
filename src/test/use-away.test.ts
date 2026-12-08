import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAway } from "@/hooks/use-away";

let state: DocumentVisibilityState = "visible";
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
    vi.spyOn(document, "visibilityState", "get").mockImplementation(() => state);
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
});
