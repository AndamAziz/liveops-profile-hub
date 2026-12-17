import type { SupabaseClient } from "@supabase/supabase-js";
import {
  forgetAccessTokens,
  fcmAccessToken,
  parseGoogleServices,
  parseServiceAccount,
  sendFcm,
  type FcmSettings,
} from "./fcm";
import type { PushSubscribe } from "./push-schemas";
import { pushMessage, type PushLang, type PushRow } from "./push-text";
import { sendPush, type VapidKeys } from "./web-push";

/**
 * Push notifications: browsers subscribe from Settings and the Android app (1.0.15+) registers
 * its Firebase token by itself (push_subscriptions, service-only, kind web / fcm), a trigger
 * queues every new notification for people with a device (push_outbox), and this server's sender
 * claims the queue every couple of seconds and sends each browser an encrypted Web Push and each
 * Android app a Firebase message (src/lib/fcm.ts).
 */

/** The site's address for links inside Android notifications. */
const SITE = "https://tik.andam.uk";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as SupabaseClient;
}

function vapid(): VapidKeys | null {
  const publicKey = process.env["VAPID_PUBLIC_KEY"];
  const privateKey = process.env["VAPID_PRIVATE_KEY"];
  if (!publicKey || !privateKey) return null;
  return { publicKey, privateKey, subject: process.env["VAPID_SUBJECT"] || "https://tik.andam.uk" };
}

let fcmCache: { at: number; value: FcmSettings | null } | null = null;

/**
 * Firebase settings: FCM_* environment lines on the server, else what the owner uploaded in
 * Admin → Integrations (push_fcm_config). Kept a minute.
 */
export async function fcmSettings(): Promise<FcmSettings | null> {
  if (fcmCache && Date.now() - fcmCache.at < 60000) return fcmCache.value;
  const env = (k: string) => process.env[k]?.trim() ?? "";
  let value: FcmSettings | null = null;
  if (env("FCM_PROJECT_ID") && env("FCM_CLIENT_EMAIL") && env("FCM_PRIVATE_KEY")) {
    const app = {
      appId: env("FCM_APP_ID"),
      apiKey: env("FCM_API_KEY"),
      projectId: env("FCM_PROJECT_ID"),
      senderId: env("FCM_SENDER_ID"),
    };
    value = {
      project_id: env("FCM_PROJECT_ID"),
      client_email: env("FCM_CLIENT_EMAIL"),
      private_key: env("FCM_PRIVATE_KEY").replace(/\\n/g, "\n"),
      app,
    };
  } else {
    try {
      const db = await admin();
      const { data } = await db
        .from("push_fcm_config")
        .select("project_id, client_email, private_key, app_id, api_key, sender_id")
        .maybeSingle();
      const row = data as {
        project_id: string;
        client_email: string;
        private_key: string;
        app_id: string;
        api_key: string;
        sender_id: string;
      } | null;
      if (row)
        value = {
          project_id: row.project_id,
          client_email: row.client_email,
          private_key: row.private_key,
          app: {
            appId: row.app_id,
            apiKey: row.api_key,
            projectId: row.project_id,
            senderId: row.sender_id,
          },
        };
    } catch {
      value = null;
    }
  }
  fcmCache = { at: Date.now(), value };
  return value;
}

/** For the page: the VAPID key (browsers) and the Android app's Firebase values (app 1.0.15+). */
export async function pushPublicKey() {
  const fcm = await fcmSettings();
  const app = fcm?.app.appId && fcm.app.apiKey && fcm.app.senderId ? fcm.app : null;
  return { key: vapid()?.publicKey ?? null, app };
}

const saves = new Map<string, number[]>();

export async function savePushSubscription(userId: string, data: PushSubscribe) {
  if (!vapid()) throw new Error("Notifications are not available yet.");
  const now = Date.now();
  const recent = (saves.get(userId) ?? []).filter((t) => now - t < 3600000);
  if (recent.length >= 30)
    throw new Error("Too many tries. Please wait a few minutes and try again.");
  saves.set(userId, [...recent, now]);
  const db = await admin();
  const { error } = await db.from("push_subscriptions").upsert(
    {
      user_id: userId,
      endpoint: data.endpoint,
      p256dh: data.p256dh,
      auth: data.auth,
      lang: data.lang,
      failures: 0,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "endpoint" },
  );
  if (error) throw new Error("Unable to turn on notifications");
  // At most 10 devices per account: the oldest ones go.
  const { data: rows } = await db
    .from("push_subscriptions")
    .select("id")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });
  const extra = (rows ?? []).slice(10).map((r: { id: string }) => r.id);
  if (extra.length) await db.from("push_subscriptions").delete().in("id", extra);
  return { ok: true };
}

/** The Android app's Firebase token, kept like a browser device (kind fcm, no keys). */
export async function saveAppPushDevice(userId: string, token: string, lang: PushLang) {
  if (!(await fcmSettings())) throw new Error("Notifications are not available yet.");
  const now = Date.now();
  const recent = (saves.get(userId) ?? []).filter((t) => now - t < 3600000);
  if (recent.length >= 30)
    throw new Error("Too many tries. Please wait a few minutes and try again.");
  saves.set(userId, [...recent, now]);
  const db = await admin();
  const { error } = await db.from("push_subscriptions").upsert(
    {
      user_id: userId,
      endpoint: `fcm:${token}`,
      p256dh: "",
      auth: "",
      kind: "fcm",
      lang,
      failures: 0,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "endpoint" },
  );
  if (error) throw new Error("Unable to turn on notifications");
  const { data: rows } = await db
    .from("push_subscriptions")
    .select("id")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });
  const extra = (rows ?? []).slice(10).map((r: { id: string }) => r.id);
  if (extra.length) await db.from("push_subscriptions").delete().in("id", extra);
  return { ok: true };
}

export async function removePushSubscription(userId: string, endpoint: string) {
  const db = await admin();
  await db.from("push_subscriptions").delete().eq("user_id", userId).eq("endpoint", endpoint);
  return { ok: true };
}

type Claimed = PushRow & {
  user_id: string;
  unread: number;
  subs: { endpoint: string; p256dh: string; auth: string; lang: PushLang; kind?: string }[];
};

/** One "is LIVE" push per host and person every 20 minutes (a host restarting a LIVE never spams). */
const liveSent = new Map<string, number>();

async function sendBatch(db: SupabaseClient, keys: VapidKeys | null) {
  const { data, error } = await db.rpc("push_claim", { _limit: 100 });
  if (error) throw error;
  const rows = (data ?? []) as Claimed[];
  const fcm = rows.some((r) => r.subs.some((s) => s.kind === "fcm")) ? await fcmSettings() : null;
  const now = Date.now();
  const jobs: Promise<void>[] = [];
  for (const row of rows) {
    if (row.kind === "live_started") {
      const k = `${row.user_id}:${row.actor_id}`;
      if (now - (liveSent.get(k) ?? 0) < 20 * 60000) continue;
      liveSent.set(k, now);
    }
    for (const sub of row.subs) {
      const msg = pushMessage(row, sub.lang);
      if (!msg) continue;
      const live = row.kind === "live_started";
      const gone = async (result: string) => {
        if (result === "gone")
          await db.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
      };
      if (sub.kind === "fcm") {
        if (!fcm) continue;
        jobs.push(
          sendFcm(
            fcm,
            sub.endpoint.slice(4),
            {
              id: row.id,
              title: msg.title,
              body: msg.body,
              url: `${SITE}${msg.url}`,
              tag: msg.tag,
              channel: live ? "live" : "general",
              unread: String(row.unread ?? 0),
            },
            { ttl: live ? 1800 : 86400, high: true },
          ).then(gone),
        );
        continue;
      }
      if (!keys) continue;
      jobs.push(
        sendPush(sub, { ...msg, unread: row.unread, icon: "/icon-192.png?v=2" }, keys, {
          ttl: live ? 1800 : 86400,
          urgency: live ? "high" : "normal",
        }).then(gone),
      );
    }
  }
  await Promise.allSettled(jobs);
  if (liveSent.size > 50000) {
    for (const [k, t] of liveSent) if (now - t > 20 * 60000) liveSent.delete(k);
  }
  return rows.length;
}

/** Starts the sender once per server process (node server only; browsers need the VAPID keys). */
export function startPushSender() {
  const g = globalThis as unknown as { __ktPushSender?: boolean };
  const keys = vapid();
  if (g.__ktPushSender) return;
  g.__ktPushSender = true;
  let quietErrors = 0;
  const tick = async () => {
    let next = 2500;
    try {
      const db = await admin();
      const n = await sendBatch(db, keys);
      if (n >= 100) next = 50;
      quietErrors = 0;
    } catch (e) {
      if (quietErrors++ < 3) console.warn("[push] sender:", e instanceof Error ? e.message : e);
      next = 15000;
    }
    // unref: the sender never keeps the process alive, so a restart is not held up by it.
    setTimeout(() => void tick(), next).unref?.();
  };
  setTimeout(() => void tick(), 3000).unref?.();
  console.log("[push] sender started");
}

/** Admin → Integrations: whether Android notifications are set up (never the private key). */
export async function fcmStatus() {
  const settings = await fcmSettings();
  const db = await admin();
  const [{ data: row }, { count }] = await Promise.all([
    db.from("push_fcm_config").select("project_id, client_email, updated_at").maybeSingle(),
    db.from("push_subscriptions").select("id", { count: "exact", head: true }).eq("kind", "fcm"),
  ]);
  const saved = row as { project_id: string; client_email: string; updated_at: string } | null;
  return {
    configured: Boolean(settings),
    source: process.env["FCM_PROJECT_ID"] ? "server" : saved ? "admin" : null,
    projectId: settings?.project_id ?? null,
    clientEmail: settings?.client_email ?? null,
    updatedAt: saved?.updated_at ?? null,
    devices: count ?? 0,
  };
}

/**
 * Saves the two Firebase files after checking them: the app file must be for uk.andam.kurdtik
 * and the same project, and Google must accept the key. Then a test goes to the admin's own
 * phones that already have the app (1.0.15+).
 */
export async function saveFcmFiles(actor: string, serviceAccount: string, googleServices: string) {
  const sa = parseServiceAccount(serviceAccount);
  if (!sa) throw new Error("The service account key file is not right.");
  const app = parseGoogleServices(googleServices);
  if (!app) throw new Error("google-services.json is not for the Kurd Tik app (uk.andam.kurdtik).");
  if (app.projectId !== sa.project_id)
    throw new Error("The two files are from different Firebase projects.");
  forgetAccessTokens();
  try {
    await fcmAccessToken(sa);
  } catch {
    throw new Error("Google did not accept this key. Download a new key and try again.");
  }
  const db = await admin();
  const r = await db.rpc("admin_set_fcm_config", {
    _actor: actor,
    _config: {
      project_id: sa.project_id,
      client_email: sa.client_email,
      private_key: sa.private_key,
      app_id: app.appId,
      api_key: app.apiKey,
      sender_id: app.senderId,
    },
  });
  if (r.error) throw new Error("Unable to save the Firebase settings");
  fcmCache = null;
  const settings = await fcmSettings();
  const { data: mine } = await db
    .from("push_subscriptions")
    .select("endpoint, lang")
    .eq("user_id", actor)
    .eq("kind", "fcm");
  let sent = 0;
  for (const d of (mine ?? []) as { endpoint: string; lang: PushLang }[]) {
    if (!settings) break;
    const title = d.lang === "ckb" ? "کورد تیک" : d.lang === "ar" ? "كورد تيك" : "Kurd Tik";
    const body =
      d.lang === "ckb"
        ? "ئاگادارکردنەوەکان کار دەکەن ✓"
        : d.lang === "ar"
          ? "الإشعارات تعمل ✓"
          : "Notifications are working ✓";
    const result = await sendFcm(
      settings,
      d.endpoint.slice(4),
      {
        id: `test-${Date.now()}`,
        title,
        body,
        url: `${SITE}/notifications`,
        tag: "test",
        channel: "general",
        unread: "0",
      },
      { ttl: 600, high: true },
    ).catch(() => "failed");
    if (result === "ok") sent++;
  }
  return { ok: true, projectId: sa.project_id, tested: sent };
}
