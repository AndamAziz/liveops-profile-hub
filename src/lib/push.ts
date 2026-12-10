import { pushConfig, pushSubscribe, pushUnsubscribe } from "./push.functions";
import { b64urlToBytes } from "./web-push";

/**
 * Push notifications on this device. iPhone gets them only in the home-screen app (iOS 16.4+);
 * Android's Chrome, desktop browsers and the iPhone home-screen app all use the same Web Push.
 * The Android app's WebView has no Push API.
 */
export type PushSupport = "ok" | "ios-install" | "app" | "unsupported";
export type PushLang = "en" | "ckb" | "ar";

export function pushSupport(): PushSupport {
  if (typeof window === "undefined") return "unsupported";
  const cls = document.documentElement.classList;
  if (cls.contains("kt-native")) return "app";
  const ok = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (ok) return "ok";
  if (cls.contains("kt-ios") && !cls.contains("kt-standalone")) return "ios-install";
  return "unsupported";
}

export function registerServiceWorker() {
  if (pushSupport() !== "ok") return;
  void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
}

async function registration() {
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (existing) return existing;
  await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  return navigator.serviceWorker.ready;
}

const SAVED = "kt-push-saved";

async function save(sub: PushSubscription, lang: PushLang) {
  const j = sub.toJSON();
  if (!j.endpoint || !j.keys?.["p256dh"] || !j.keys["auth"]) throw new Error("Try again");
  await pushSubscribe({
    data: { endpoint: j.endpoint, p256dh: j.keys["p256dh"], auth: j.keys["auth"], lang },
  });
  localStorage.setItem(SAVED, `${lang}|${new Date().toDateString()}|${j.endpoint}`);
}

export async function pushEnabled() {
  if (pushSupport() !== "ok" || Notification.permission !== "granted") return false;
  const reg = await navigator.serviceWorker.getRegistration("/");
  return Boolean(await reg?.pushManager.getSubscription());
}

/** Turns notifications on (asks permission first: iPhone needs it straight from the tap). */
export async function enablePush(lang: PushLang): Promise<"on" | "denied" | "unavailable"> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return "denied";
  const { key } = await pushConfig();
  if (!key) return "unavailable";
  const reg = await registration();
  const appKey = b64urlToBytes(key);
  let sub = await reg.pushManager.getSubscription();
  const current = sub?.options.applicationServerKey;
  if (sub && current && !sameKey(new Uint8Array(current), appKey)) {
    await sub.unsubscribe().catch(() => {});
    sub = null;
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: appKey });
  await save(sub, lang);
  return "on";
}

function sameKey(a: Uint8Array, b: Uint8Array) {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

export async function disablePush() {
  if (pushSupport() !== "ok") return;
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  localStorage.removeItem(SAVED);
  if (!sub) return;
  await pushUnsubscribe({ data: { endpoint: sub.endpoint } }).catch(() => {});
  await sub.unsubscribe().catch(() => {});
}

/** Signing out on this device stops its notifications for that account (best effort, ≤2s). */
export async function forgetPushDevice() {
  await Promise.race([disablePush().catch(() => {}), new Promise((r) => setTimeout(r, 2000))]);
}

/** Keeps a granted device on file once a day and when the app language changes. */
export async function refreshPush(lang: PushLang) {
  if (pushSupport() !== "ok" || Notification.permission !== "granted") return;
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  if (localStorage.getItem(SAVED) === `${lang}|${new Date().toDateString()}|${sub.endpoint}`)
    return;
  await save(sub, lang).catch(() => {});
}
