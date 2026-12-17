import { useSyncExternalStore } from "react";

/**
 * The Google Play build of the Android app adds "KurdTikPlay" to its user agent, and the head
 * script in __root marks it `html.kt-play`. Google Play only allows coins bought through its own
 * billing, so that build hides buying coins, resellers and cash out (the web, the iPhone
 * home-screen app and the APK from our site keep them).
 */
export const PLAY_UA = /KurdTikPlay\b/;

export function isPlayApp(): boolean {
  if (typeof document === "undefined") return false;
  if (document.documentElement.classList.contains("kt-play")) return true;
  return typeof navigator !== "undefined" && PLAY_UA.test(navigator.userAgent);
}

const noop = () => () => {};

/** True inside the Google Play app (always false while rendering on the server). */
export function usePlayApp(): boolean {
  return useSyncExternalStore(noop, isPlayApp, () => false);
}

/** The app's Google Play page (the Play Store opens it, outside the app). */
export const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=uk.andam.kurdtik";

/**
 * Where an app update comes from. The Google Play build updates only through Google Play: Play
 * forbids an app from Play updating itself from elsewhere, and our site's copy mixed into a Play
 * install is how a phone ends up refusing the next Play update ("Can't install").
 */
export function appUpdateUrl(playApp: boolean, siteApk: string): string {
  return playApp ? PLAY_STORE_URL : siteApk;
}
