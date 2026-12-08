/**
 * Google sign-in for the Android app. Google refuses sign-in inside a WebView, so the app opens
 * /app-login in the phone's browser with a one-time code from the app. That page remembers the
 * code (in the browser) and starts Google; when Supabase sends the browser back to /auth with
 * the session in the URL, a small script in the page head takes the session out of the URL
 * before the browser's own Supabase client can keep it, and the page hands it to the app through
 * kurdtik://login (only the app with the matching one-time code accepts it). The browser never
 * holds the session, so the app's refresh token is never shared with it.
 */
export const APP_LOGIN_KEY = "kt-app-login";
/** How long a sign-in started from the app may take before the browser forgets it. */
export const APP_LOGIN_MS = 10 * 60_000;
const NONCE = /^[A-Za-z0-9_-]{16,64}$/;

type NativeAuth = { openAuth: (provider: string) => void };

/** The Android app's bridge, when this app version can sign in through the browser. */
export function nativeAuth(): NativeAuth | null {
  if (typeof window === "undefined") return null;
  const bridge = (window as unknown as { KurdTikNative?: Partial<NativeAuth> }).KurdTikNative;
  return bridge && typeof bridge.openAuth === "function" ? (bridge as NativeAuth) : null;
}

/** In the browser: remember that this Google sign-in was started by the app with `nonce`. */
export function rememberAppLogin(nonce: string, now = Date.now()) {
  if (!NONCE.test(nonce)) return false;
  localStorage.setItem(APP_LOGIN_KEY, JSON.stringify({ n: nonce, at: now }));
  return true;
}

/**
 * The kurdtik://login link (as an Android intent: URL for this app only) carrying the session
 * from the sign-in redirect's URL fragment. Null when anything is missing or malformed.
 */
export function appReturnUrl(fragment: string, nonce: string) {
  if (!NONCE.test(nonce)) return null;
  const p = new URLSearchParams(fragment.replace(/^#/, ""));
  const access = p.get("access_token") ?? "";
  const refresh = p.get("refresh_token") ?? "";
  if (!/^[A-Za-z0-9_.-]+$/.test(access) || !/^[A-Za-z0-9_-]+$/.test(refresh)) return null;
  const q = new URLSearchParams({ n: nonce, access_token: access, refresh_token: refresh });
  for (const key of ["expires_in", "expires_at"]) {
    const v = p.get(key);
    if (v && /^\d+$/.test(v)) q.set(key, v);
  }
  q.set("token_type", "bearer");
  return `intent://login?${q.toString()}#Intent;scheme=kurdtik;package=uk.andam.kurdtik;end`;
}

/**
 * Runs in the page head before any app code: on the browser's return from a sign-in the app
 * started, moves the session out of the URL into window.__ktAppLogin. Kept in plain ES5.
 */
export const APP_LOGIN_INTERCEPT = `(function(){try{
var h=location.hash;if(h.indexOf("access_token=")<0)return;
if(navigator.userAgent.indexOf("KurdTikAndroid")>=0)return;
var s=JSON.parse(localStorage.getItem("${APP_LOGIN_KEY}")||"null");
if(!s||typeof s.n!=="string"||!(Date.now()-s.at<${APP_LOGIN_MS}))return;
localStorage.removeItem("${APP_LOGIN_KEY}");
window.__ktAppLogin={n:s.n,f:h.slice(1)};
history.replaceState(null,"",location.pathname+location.search);
}catch(e){}})();`;

/** What the head script found, once (the page then sends it to the app). */
export function takeAppLogin(): { n: string; f: string } | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { __ktAppLogin?: { n: string; f: string } };
  const found = w.__ktAppLogin ?? null;
  delete w.__ktAppLogin;
  return found;
}
