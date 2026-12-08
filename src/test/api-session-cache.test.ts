import { beforeEach, describe, expect, it, vi } from "vitest";

const getUser = vi.fn();
const closed = vi.fn();
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: { getUser },
    from: () => ({ select: () => ({ eq: () => ({ single: closed }) }) }),
  }),
}));

import { authenticateAndroid } from "@/lib/android-api.server";

function token(sub: string, expInSeconds: number) {
  const part = (v: object) => btoa(JSON.stringify(v)).replace(/=+$/, "");
  return `${part({ alg: "HS256" })}.${part({ sub, exp: Math.floor(Date.now() / 1000) + expInSeconds })}.sig`;
}
const request = (t: string) =>
  new Request("https://example.test/api", { headers: { authorization: `Bearer ${t}` } });

describe("API session check", () => {
  beforeEach(() => {
    process.env["SUPABASE_URL"] = "https://example.supabase.co";
    process.env["SUPABASE_PUBLISHABLE_KEY"] = "sb_publishable_test";
    getUser.mockReset();
    closed.mockReset();
    closed.mockResolvedValue({ data: { closed_at: null }, error: null });
  });

  it("asks the auth server once, then trusts the same session for a moment", async () => {
    const t = token("u1", 3600);
    getUser.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
    expect((await authenticateAndroid(request(t)))?.userId).toBe("u1");
    expect((await authenticateAndroid(request(t)))?.userId).toBe("u1");
    expect(getUser).toHaveBeenCalledTimes(1);
    expect(closed).toHaveBeenCalledTimes(1);
  });

  it("never remembers a rejected or closed session", async () => {
    const bad = token("u2", 3600);
    getUser.mockResolvedValue({ data: { user: null }, error: new Error("invalid") });
    expect(await authenticateAndroid(request(bad))).toBeNull();
    expect(await authenticateAndroid(request(bad))).toBeNull();
    expect(getUser).toHaveBeenCalledTimes(2);

    const gone = token("u3", 3600);
    getUser.mockResolvedValue({ data: { user: { id: "u3" } }, error: null });
    closed.mockResolvedValue({ data: { closed_at: "2026-01-01" }, error: null });
    expect(await authenticateAndroid(request(gone))).toBeNull();
    expect(await authenticateAndroid(request(gone))).toBeNull();
    expect(getUser).toHaveBeenCalledTimes(4);
  });

  it("does not trust a session past its own expiry", async () => {
    const t = token("u4", -5);
    getUser.mockResolvedValue({ data: { user: { id: "u4" } }, error: null });
    await authenticateAndroid(request(t));
    await authenticateAndroid(request(t));
    expect(getUser).toHaveBeenCalledTimes(2);
  });
});
