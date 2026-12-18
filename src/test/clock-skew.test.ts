import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GoTrueClient } from "@supabase/auth-js";

import {
  SKEW_SAFETY_S,
  clockSkew,
  deviceExpiry,
  fixStoredExpiry,
  noteServerDate,
  noteSkew,
  onSessionSaved,
  resetClockSkew,
  skewFromDateHeader,
  skewFromFreshToken,
  tokenTimes,
} from "@/lib/clock-skew";

const b64 = (o: object) =>
  btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
const jwt = (iat: number, exp: number) =>
  `${b64({ alg: "HS256" })}.${b64({ sub: "u1", iat, exp, role: "authenticated" })}.sig`;
const KEY = "sb-abcdefgh-auth-token";
const HOUR = 3600_000;

beforeEach(() => {
  localStorage.clear();
  resetClockSkew();
});
afterEach(() => vi.useRealTimers());

describe("clock skew helpers", () => {
  it("reads token times and measures the difference", () => {
    const t = jwt(1_000, 4_600);
    expect(tokenTimes(t)).toEqual({ iat: 1_000, exp: 4_600 });
    expect(tokenTimes("bad")).toEqual({ iat: null, exp: null });
    expect(skewFromFreshToken(t, 1_000_000 + 3 * HOUR)).toBe(3 * HOUR);
    expect(
      skewFromDateHeader("Thu, 18 Dec 2026 10:00:00 GMT", Date.parse("2026-12-18T12:00:00.500Z")),
    ).toBe(2 * HOUR);
    expect(skewFromDateHeader(null)).toBeNull();
  });

  it("leaves small drifts alone and moves the expiry by a real difference, a little early", () => {
    expect(deviceExpiry(5_000, null)).toBe(5_000);
    expect(deviceExpiry(5_000, 20_000)).toBe(5_000);
    expect(deviceExpiry(5_000, 2 * HOUR)).toBe(5_000 + 7_200 - SKEW_SAFETY_S);
    expect(deviceExpiry(5_000, -HOUR)).toBe(5_000 - 3_600 - SKEW_SAFETY_S);
  });

  it("keeps one estimate until a clearly different one arrives", () => {
    expect(noteSkew(HOUR)).toBe(true);
    expect(noteSkew(HOUR + 5_000)).toBe(false);
    expect(clockSkew()).toBe(HOUR);
    expect(noteSkew(0)).toBe(true);
  });

  it("rewrites only the stored expiry, and puts the real one back", () => {
    const token = jwt(1_000, 4_600);
    localStorage.setItem(
      KEY,
      JSON.stringify({ access_token: token, refresh_token: "r", expires_at: 4_600 }),
    );
    localStorage.setItem("other", "x");
    expect(fixStoredExpiry(2 * HOUR)).toBe(true);
    const saved = JSON.parse(localStorage.getItem(KEY)!);
    expect(saved).toEqual({
      access_token: token,
      refresh_token: "r",
      expires_at: 4_600 + 7_200 - SKEW_SAFETY_S,
    });
    expect(fixStoredExpiry(2 * HOUR)).toBe(false);
    expect(fixStoredExpiry(null)).toBe(true);
    expect(JSON.parse(localStorage.getItem(KEY)!).expires_at).toBe(4_600);
    expect(localStorage.getItem("other")).toBe("x");
  });

  it("measures from a refreshed token and from our server's Date header", () => {
    vi.useFakeTimers();
    const server = Date.parse("2026-12-18T10:00:00Z");
    vi.setSystemTime(server + 3 * HOUR);
    const iat = server / 1000;
    localStorage.setItem(
      KEY,
      JSON.stringify({ access_token: jwt(iat, iat + 3600), expires_at: iat + 3600 }),
    );
    onSessionSaved("TOKEN_REFRESHED", jwt(iat, iat + 3600));
    expect(clockSkew()).toBe(3 * HOUR);
    expect(JSON.parse(localStorage.getItem(KEY)!).expires_at).toBe(
      iat + 3600 + 3 * 3600 - SKEW_SAFETY_S,
    );
    // The phone's clock was fixed: the next answer from our server says so.
    vi.setSystemTime(server + 60_000);
    noteServerDate(new Date(server + 60_000).toUTCString());
    expect(Math.abs(clockSkew()!)).toBeLessThan(1_000);
    expect(JSON.parse(localStorage.getItem(KEY)!).expires_at).toBe(iat + 3600);
  });
});

describe("the sign-in library on a phone three hours ahead", () => {
  async function refreshesFor(fixed: boolean) {
    vi.useFakeTimers({ toFake: ["Date"] });
    const server = Date.parse("2026-12-18T10:00:00Z");
    vi.setSystemTime(server + 3 * HOUR);
    let refreshes = 0;
    const fetchMock = vi.fn(async (url: string) => {
      if (String(url).includes("grant_type=refresh_token")) {
        refreshes++;
        const iat = Math.floor(server / 1000);
        const body = {
          access_token: jwt(iat, iat + 3600),
          refresh_token: `r${refreshes}`,
          token_type: "bearer",
          expires_in: 3600,
          expires_at: iat + 3600,
          user: {
            id: "u1",
            aud: "authenticated",
            role: "authenticated",
            app_metadata: {},
            user_metadata: {},
            created_at: "",
          },
        };
        return new Response(JSON.stringify(body), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response("{}", { status: 404 });
    });
    const iat = Math.floor(server / 1000);
    localStorage.setItem(
      "sb-abcdefgh-auth-token",
      JSON.stringify({
        access_token: jwt(iat, iat + 3600),
        refresh_token: "r0",
        token_type: "bearer",
        expires_in: 3600,
        expires_at: iat + 3600,
        user: {
          id: "u1",
          aud: "authenticated",
          role: "authenticated",
          app_metadata: {},
          user_metadata: {},
          created_at: "",
        },
      }),
    );
    const auth = new GoTrueClient({
      url: "https://abcdefgh.supabase.co/auth/v1",
      storageKey: "sb-abcdefgh-auth-token",
      storage: localStorage,
      autoRefreshToken: false,
      persistSession: true,
      detectSessionInUrl: false,
      fetch: fetchMock as unknown as typeof fetch,
    });
    if (fixed)
      auth.onAuthStateChange((event, session) =>
        onSessionSaved(event, session?.access_token ?? null),
      );
    await auth.initialize();
    for (let i = 0; i < 10; i++) await auth.getSession();
    return refreshes;
  }

  it("refreshes on every request without the fix, once with it", async () => {
    const without = await refreshesFor(false);
    localStorage.clear();
    resetClockSkew();
    const withFix = await refreshesFor(true);
    expect(without).toBeGreaterThanOrEqual(10);
    expect(withFix).toBe(1);
  });
});
