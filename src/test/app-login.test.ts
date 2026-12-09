import { beforeEach, describe, expect, it } from "vitest";
import {
  APP_LOGIN_INTERCEPT,
  APP_LOGIN_KEY,
  appReturnUrl,
  nativeAuth,
  rememberAppLogin,
  takeAppLogin,
} from "@/lib/app-login";

const NONCE = "abcDEF0123456789_-xyz";
const JWT = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1MSJ9.c2lnbmF0dXJl";
const FRAGMENT = `access_token=${JWT}&expires_at=1796800000&expires_in=3600&refresh_token=r3fr3sh-T0k_en&token_type=bearer&type=signup`;
const runIntercept = () => new Function(APP_LOGIN_INTERCEPT)();

describe("Android Google sign-in hand-off", () => {
  beforeEach(() => {
    localStorage.clear();
    takeAppLogin();
    window.history.replaceState(null, "", "/auth");
  });

  it("builds an intent link for this app only, carrying the session and the app's code", () => {
    const url = appReturnUrl(`#${FRAGMENT}`, NONCE)!;
    expect(url.startsWith("intent://login?")).toBe(true);
    expect(url.endsWith("#Intent;scheme=kurdtik;package=uk.andam.kurdtik;end")).toBe(true);
    const q = new URLSearchParams(url.slice("intent://login?".length, url.indexOf("#")));
    expect(q.get("n")).toBe(NONCE);
    expect(q.get("access_token")).toBe(JWT);
    expect(q.get("refresh_token")).toBe("r3fr3sh-T0k_en");
    expect(q.get("expires_in")).toBe("3600");
    expect(q.get("token_type")).toBe("bearer");
    expect(q.has("type")).toBe(false);
  });

  it("refuses a missing session, odd characters or a bad code", () => {
    expect(appReturnUrl("access_token=x", NONCE)).toBeNull();
    expect(appReturnUrl(`access_token=a;b&refresh_token=c`, NONCE)).toBeNull();
    expect(appReturnUrl(FRAGMENT, "short")).toBeNull();
    expect(appReturnUrl(FRAGMENT, "bad code with spaces!!")).toBeNull();
  });

  it("takes the session out of the browser's URL only for a sign-in the app started", () => {
    rememberAppLogin(NONCE);
    window.history.replaceState(null, "", `/auth#${FRAGMENT}`);
    runIntercept();
    expect(window.location.hash).toBe("");
    expect(localStorage.getItem(APP_LOGIN_KEY)).toBeNull();
    expect(takeAppLogin()).toEqual({ n: NONCE, f: FRAGMENT });
    expect(takeAppLogin()).toBeNull();
  });

  it("leaves a normal browser sign-in alone", () => {
    window.history.replaceState(null, "", `/auth#${FRAGMENT}`);
    runIntercept();
    expect(window.location.hash).toBe(`#${FRAGMENT}`);
    expect(takeAppLogin()).toBeNull();
  });

  it("forgets an app sign-in after ten minutes", () => {
    rememberAppLogin(NONCE, Date.now() - 11 * 60_000);
    window.history.replaceState(null, "", `/auth#${FRAGMENT}`);
    runIntercept();
    expect(window.location.hash).toBe(`#${FRAGMENT}`);
    expect(takeAppLogin()).toBeNull();
  });

  it("uses the browser path only in an app version that has it", () => {
    const w = window as unknown as { KurdTikNative?: object };
    w.KurdTikNative = { share() {}, copy() {} };
    expect(nativeAuth()).toBeNull();
    w.KurdTikNative = { share() {}, copy() {}, openAuth() {} };
    expect(nativeAuth()).not.toBeNull();
    delete w.KurdTikNative;
  });
});
