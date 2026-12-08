import { act, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const calls: unknown[] = [];
// The first token request fails (server unavailable); later ones never answer.
vi.mock("@/lib/community-queries", async (orig) => ({
  ...(await orig<typeof import("@/lib/community-queries")>()),
  authenticatedApi: (_path: string, body: unknown) => {
    calls.push(body);
    return calls.length === 1
      ? Promise.reject(new Error("Service is not configured or unavailable"))
      : new Promise(() => {});
  },
}));

import { LiveStage } from "@/components/kt/live-stage";

const room = "7d6f3c2e-1111-4a5b-9c8d-000000000003";

describe("LIVE stage reconnect", () => {
  afterEach(() => vi.useRealTimers());

  it("retries quickly and tells the server why the last try failed", async () => {
    vi.useFakeTimers();
    render(
      <LiveStage
        roomId={room}
        host={{ id: "host", name: "Karwan", avatar: null }}
        guests={[]}
        selfId="viewer"
        publishing={false}
        startCamera={false}
      />,
    );
    // Let the media library load and the first request fail.
    await act(async () => {
      await vi.dynamicImportSettled?.();
      for (let i = 0; i < 20; i++) await Promise.resolve();
    });
    await vi.waitFor(() => expect(calls).toHaveLength(1), { timeout: 5000, interval: 20 });
    await act(async () => void vi.advanceTimersByTime(600));
    await vi.waitFor(() => expect(calls).toHaveLength(2), { timeout: 5000, interval: 20 });
    expect(calls[1]).toMatchObject({
      roomId: room,
      lastError: "Error: Service is not configured or unavailable",
    });
  });
});
