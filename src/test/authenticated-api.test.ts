import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: { access_token: "t" } } }) },
  },
}));

import { authenticatedApi, BUSY_MESSAGE, OFFLINE_MESSAGE } from "@/lib/community-queries";
import { isFinalError } from "@/lib/query-retry";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("authenticatedApi network failures", () => {
  it("reports a dropped network as a passing offline error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const e = await authenticatedApi("live/interactions", { op: "x" }).catch((x: unknown) => x);
    expect((e as Error).message).toBe(OFFLINE_MESSAGE);
    expect(isFinalError(e)).toBe(false);
  });

  it("does not call the server while the device is offline", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    await expect(authenticatedApi("rooms/action", { action: "join" })).rejects.toThrow(
      OFFLINE_MESSAGE,
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it("treats a gateway page (not JSON) as a busy moment", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("<html>502</html>", { status: 502 })),
    );
    await expect(authenticatedApi("gifts/send", {})).rejects.toThrow(BUSY_MESSAGE);
  });

  it("keeps refusals final", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ error: "no" }, { status: 403 })),
    );
    const e = await authenticatedApi("gifts/send", {}).catch((x: unknown) => x);
    expect(isFinalError(e)).toBe(true);
  });
});
