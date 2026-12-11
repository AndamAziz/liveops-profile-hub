import type { SupabaseClient } from "@supabase/supabase-js";
import type { PushSubscribe } from "./push-schemas";
import { pushMessage, type PushLang, type PushRow } from "./push-text";
import { sendPush, type VapidKeys } from "./web-push";

/**
 * Push notifications: devices subscribe from Settings (push_subscriptions, service-only), a trigger
 * queues every new notification for people with a device (push_outbox), and this server's sender
 * claims the queue every couple of seconds and sends each device an encrypted Web Push.
 */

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

export function pushPublicKey() {
  return { key: vapid()?.publicKey ?? null };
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

export async function removePushSubscription(userId: string, endpoint: string) {
  const db = await admin();
  await db.from("push_subscriptions").delete().eq("user_id", userId).eq("endpoint", endpoint);
  return { ok: true };
}

type Claimed = PushRow & {
  user_id: string;
  unread: number;
  subs: { endpoint: string; p256dh: string; auth: string; lang: PushLang }[];
};

/** One "is LIVE" push per host and person every 20 minutes (a host restarting a LIVE never spams). */
const liveSent = new Map<string, number>();

async function sendBatch(db: SupabaseClient, keys: VapidKeys) {
  const { data, error } = await db.rpc("push_claim", { _limit: 100 });
  if (error) throw error;
  const rows = (data ?? []) as Claimed[];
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
      jobs.push(
        sendPush(sub, { ...msg, unread: row.unread, icon: "/icon-192.png?v=2" }, keys, {
          ttl: live ? 1800 : 86400,
          urgency: live ? "high" : "normal",
        }).then(async (result) => {
          if (result === "gone")
            await db.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
        }),
      );
    }
  }
  await Promise.allSettled(jobs);
  if (liveSent.size > 50000) {
    for (const [k, t] of liveSent) if (now - t > 20 * 60000) liveSent.delete(k);
  }
  return rows.length;
}

/** Starts the sender once per server process (node server only; needs the VAPID keys). */
export function startPushSender() {
  const g = globalThis as unknown as { __ktPushSender?: boolean };
  const keys = vapid();
  if (g.__ktPushSender || !keys) return;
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
