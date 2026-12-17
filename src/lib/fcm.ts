/**
 * Notifications in the Android app: Firebase Cloud Messaging (HTTP v1) with WebCrypto only.
 * The owner uploads two files from Firebase in Admin → Integrations (google-services.json for the
 * app, and the service-account key for sending); a service-account JWT (RS256) is traded for an
 * OAuth access token, and every Android device gets a data message the app shows itself.
 */

export const ANDROID_PACKAGE = "uk.andam.kurdtik";

export type FcmServiceAccount = { project_id: string; client_email: string; private_key: string };
/** What the app needs to start Firebase (public values: every Firebase app ships them). */
export type FcmAndroidApp = { appId: string; apiKey: string; projectId: string; senderId: string };
export type FcmSettings = FcmServiceAccount & { app: FcmAndroidApp };

const PROJECT = /^[a-z][a-z0-9-]{4,40}$/;
const EMAIL = /^[A-Za-z0-9._-]+@[a-z0-9.-]+\.iam\.gserviceaccount\.com$/;
const APP_ID = /^1:[0-9]{5,20}:android:[0-9a-f]{6,40}$/;
const API_KEY = /^AIza[0-9A-Za-z_-]{20,60}$/;
const SENDER = /^[0-9]{5,20}$/;
/** An FCM registration token (letters, digits, "-", "_" and ":"). */
export const FCM_TOKEN = /^[A-Za-z0-9_:-]{20,1000}$/;

function json(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
const obj = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
const str = (v: unknown) => (typeof v === "string" ? v : "");

/** The service-account key file (Firebase → Project settings → Service accounts). */
export function parseServiceAccount(text: string): FcmServiceAccount | null {
  const o = obj(json(text));
  if (!o || o["type"] !== "service_account") return null;
  const project_id = str(o["project_id"]);
  const client_email = str(o["client_email"]);
  const private_key = str(o["private_key"]).replace(/\\n/g, "\n");
  if (!PROJECT.test(project_id) || !EMAIL.test(client_email)) return null;
  if (!private_key.startsWith("-----BEGIN PRIVATE KEY-----") || private_key.length > 7900)
    return null;
  return { project_id, client_email, private_key };
}

/** google-services.json: the Android app's Firebase values for our package. */
export function parseGoogleServices(text: string, pkg = ANDROID_PACKAGE): FcmAndroidApp | null {
  const o = obj(json(text));
  const info = obj(o?.["project_info"]);
  if (!o || !info || !Array.isArray(o["client"])) return null;
  const projectId = str(info["project_id"]);
  const senderId = str(info["project_number"]);
  for (const c of o["client"] as unknown[]) {
    const client = obj(c);
    const ci = obj(client?.["client_info"]);
    const android = obj(ci?.["android_client_info"]);
    if (!client || !ci || str(android?.["package_name"]) !== pkg) continue;
    const appId = str(ci["mobilesdk_app_id"]);
    const keys = Array.isArray(client["api_key"]) ? (client["api_key"] as unknown[]) : [];
    const apiKey = keys.map((k) => str(obj(k)?.["current_key"])).find((k) => API_KEY.test(k)) ?? "";
    if (PROJECT.test(projectId) && SENDER.test(senderId) && APP_ID.test(appId) && apiKey)
      return { appId, apiKey, projectId, senderId };
  }
  return null;
}

/** Which of the two Firebase files this is: the sending key or the app's google-services.json. */
export function firebaseFileKind(text: string): "key" | "app" | null {
  try {
    const o = JSON.parse(text) as Record<string, unknown> | null;
    if (o && o["type"] === "service_account") return "key";
    if (o && o["project_info"] && Array.isArray(o["client"])) return "app";
  } catch {
    return null;
  }
  return null;
}

const enc = new TextEncoder();
const b64url = (bytes: ArrayBuffer | Uint8Array) => {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = "";
  for (let i = 0; i < b.length; i++) bin += String.fromCharCode(b[i] ?? 0);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

function pemBody(pem: string) {
  const b64 = pem.replace(/-----[A-Z ]+-----/g, "").replace(/\s+/g, "");
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** The signed request for an access token (Google's OAuth "JWT bearer" grant). */
export async function signJwt(sa: FcmServiceAccount, now = Date.now()) {
  const iat = Math.floor(now / 1000);
  const head = b64url(enc.encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const claims = b64url(
    enc.encode(
      JSON.stringify({
        iss: sa.client_email,
        scope: "https://www.googleapis.com/auth/firebase.messaging",
        aud: "https://oauth2.googleapis.com/token",
        iat,
        exp: iat + 3600,
      }),
    ),
  );
  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemBody(sa.private_key),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, enc.encode(`${head}.${claims}`));
  return `${head}.${claims}.${b64url(sig)}`;
}

type Fetch = typeof fetch;
const tokens = new Map<string, { token: string; until: number }>();

/** An OAuth access token for sending (kept until five minutes before it runs out). */
export async function fcmAccessToken(sa: FcmServiceAccount, fetcher: Fetch = fetch) {
  const cacheKey = `${sa.client_email}|${sa.private_key.length}|${sa.private_key.slice(-40)}`;
  const hit = tokens.get(cacheKey);
  if (hit && hit.until > Date.now()) return hit.token;
  const res = await fetcher("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: await signJwt(sa),
    }),
    signal: AbortSignal.timeout(10000),
  });
  const body = obj(await res.json().catch(() => null));
  const token = str(body?.["access_token"]);
  if (!res.ok || !token) throw new Error(`Google refused the key (${res.status})`);
  const seconds = Number(body?.["expires_in"]) || 3600;
  tokens.set(cacheKey, { token, until: Date.now() + Math.max(60, seconds - 300) * 1000 });
  return token;
}

export function forgetAccessTokens() {
  tokens.clear();
}

export type FcmResult = "ok" | "gone" | "retry" | "failed";

/** What a send answer means: "gone" removes the device (uninstalled, signed out, other project). */
export function fcmResult(status: number, body: unknown): FcmResult {
  if (status >= 200 && status < 300) return "ok";
  const error = obj(obj(body)?.["error"]);
  const message = str(error?.["message"]).toLowerCase();
  const codes = (Array.isArray(error?.["details"]) ? (error["details"] as unknown[]) : []).map(
    (d) => str(obj(d)?.["errorCode"]),
  );
  if (status === 404 || codes.includes("UNREGISTERED")) return "gone";
  if (codes.includes("SENDER_ID_MISMATCH")) return "gone";
  if (status === 400 && message.includes("registration token")) return "gone";
  if (status === 401 || status === 429 || status >= 500) return "retry";
  return "failed";
}

/** One data message to one Android device (the app builds the notification from it). */
export async function sendFcm(
  settings: FcmServiceAccount,
  token: string,
  data: Record<string, string>,
  opts: { ttl: number; high: boolean },
  fetcher: Fetch = fetch,
): Promise<FcmResult> {
  if (!FCM_TOKEN.test(token)) return "gone";
  const access = await fcmAccessToken(settings, fetcher);
  const res = await fetcher(
    `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(settings.project_id)}/messages:send`,
    {
      method: "POST",
      headers: { authorization: `Bearer ${access}`, "content-type": "application/json" },
      body: JSON.stringify({
        message: {
          token,
          data,
          android: { priority: opts.high ? "HIGH" : "NORMAL", ttl: `${Math.round(opts.ttl)}s` },
        },
      }),
      signal: AbortSignal.timeout(10000),
    },
  );
  const result = fcmResult(res.status, await res.json().catch(() => null));
  if (res.status === 401) forgetAccessTokens();
  return result;
}
