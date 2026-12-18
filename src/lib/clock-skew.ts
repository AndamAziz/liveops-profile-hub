/**
 * Phones with a wrong clock (log check, 18 Dec 2026: one iPhone refreshed its sign-in 1,300 times in
 * 90 minutes and its profile photo upload failed ten times). The sign-in library decides whether
 * the access token has expired with the phone's own clock (`expires_at * 1000 - Date.now()`), so a
 * phone that runs an hour or more ahead sees every token as expired and refreshes it on every
 * request; a phone that runs behind keeps sending tokens the server already refuses.
 *
 * Fix: measure how far the phone's clock is from the server's (a freshly issued token's `iat`, and
 * the `Date` header of our own API answers) and keep the stored session's `expires_at` in the
 * phone's own terms (the token's real `exp` + the difference, 30s early). The token itself is never
 * changed, and at every page load the real `exp` is put back first, so a clock fixed in between
 * can never make an expired token look valid.
 */

/** Below this difference nothing is changed (ordinary clocks drift a few seconds). */
export const SKEW_MIN_MS = 60_000;
/** A new measurement replaces the old one only when it differs by more than this. */
export const SKEW_STEP_MS = 20_000;
/** The adjusted expiry comes this much early, so a small measuring error never costs a request. */
export const SKEW_SAFETY_S = 30;

let skewMs: number | null = null;

/** The phone's clock minus the server's, in ms (null until measured). */
export function clockSkew() {
  return skewMs;
}

/** For tests. */
export function resetClockSkew() {
  skewMs = null;
}

/** Reads a JWT's payload (no signature check: only its own times are used). */
export function tokenTimes(token: string): { iat: number | null; exp: number | null } {
  try {
    const part = token.split(".")[1];
    if (!part) return { iat: null, exp: null };
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const json = JSON.parse(atob(b64 + "===".slice((b64.length + 3) % 4))) as Record<
      string,
      unknown
    >;
    const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
    return { iat: n(json["iat"]), exp: n(json["exp"]) };
  } catch {
    return { iat: null, exp: null };
  }
}

/** The stored expiry, in the phone's own clock, for a token whose real expiry is `exp`. */
export function deviceExpiry(exp: number, skew: number | null) {
  if (skew === null || Math.abs(skew) < SKEW_MIN_MS) return exp;
  return exp + Math.floor(skew / 1000) - SKEW_SAFETY_S;
}

/** Takes a new measurement; true when the estimate changed. */
export function noteSkew(ms: number) {
  if (!Number.isFinite(ms)) return false;
  if (skewMs !== null && Math.abs(ms - skewMs) <= SKEW_STEP_MS) return false;
  skewMs = ms;
  return true;
}

/** From a token the server has just issued (its `iat` is the server's "now"). */
export function skewFromFreshToken(token: string, now = Date.now()) {
  const { iat } = tokenTimes(token);
  return iat === null ? null : now - iat * 1000;
}

/** From an HTTP `Date` header (whole seconds, so the middle of that second is used). */
export function skewFromDateHeader(date: string | null, receivedAt = Date.now()) {
  if (!date) return null;
  const at = Date.parse(date);
  return Number.isFinite(at) ? receivedAt - (at + 500) : null;
}

const SESSION_KEY = /^sb-[a-z0-9]+-auth-token$/;

function storage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/**
 * Rewrites the stored session's `expires_at` to `deviceExpiry(token exp, skew)` (the real `exp`
 * when `skew` is null). Returns true when it wrote something.
 */
export function fixStoredExpiry(skew: number | null, store: Storage | null = storage()) {
  if (!store) return false;
  let wrote = false;
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i);
    if (!key || !SESSION_KEY.test(key)) continue;
    const raw = store.getItem(key);
    if (!raw) continue;
    try {
      const session = JSON.parse(raw) as Record<string, unknown>;
      const token = session["access_token"];
      if (typeof token !== "string") continue;
      const { exp } = tokenTimes(token);
      if (exp === null) continue;
      const want = deviceExpiry(exp, skew);
      if (session["expires_at"] === want) continue;
      session["expires_at"] = want;
      store.setItem(key, JSON.stringify(session));
      wrote = true;
    } catch {
      // A session we cannot read is left to the sign-in library.
    }
  }
  return wrote;
}

/** Our API answered: its Date header tells the server's time. */
export function noteServerDate(date: string | null, receivedAt = Date.now()) {
  const s = skewFromDateHeader(date, receivedAt);
  if (s !== null && noteSkew(s)) fixStoredExpiry(skewMs);
}

/** The sign-in library saved a session: measure from a fresh token, then keep the expiry right. */
export function onSessionSaved(event: string, accessToken: string | null) {
  if (!accessToken) return;
  if (event === "TOKEN_REFRESHED") {
    const s = skewFromFreshToken(accessToken);
    if (s !== null) noteSkew(s);
  }
  fixStoredExpiry(skewMs);
}

// Every page load starts from the token's real expiry (a clock fixed since the last visit must
// never make an expired token look valid); it is adjusted again once measured.
if (typeof window !== "undefined") fixStoredExpiry(null);
