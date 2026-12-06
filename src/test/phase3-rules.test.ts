// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import type { Database } from "@/integrations/supabase/types";
import { battleCreateSchema, roomActionSchema, moderationSchema } from "@/lib/phase3-schemas";

const idA = "fa846792-4420-4356-b981-08e16d1946bd";
const idB = "ab846792-4420-4356-b981-08e16d1946bd";
describe("Phase 3 input boundaries", () => {
  it("defaults to a five-minute timer", () => {
    expect(battleCreateSchema.parse({ roomA: idA, roomB: idB }).duration).toBe(300);
  });
  it("requires two different rooms", () => {
    expect(battleCreateSchema.safeParse({ roomA: idA, roomB: idA }).success).toBe(false);
  });
  it("never accepts client scores", () => {
    expect(battleCreateSchema.safeParse({ roomA: idA, roomB: idB, score: 999 }).success).toBe(
      false,
    );
  });
  it("never accepts a forged chat author", () => {
    expect(
      roomActionSchema.safeParse({ roomId: idA, action: "chat", body: "Hello", userId: idB })
        .success,
    ).toBe(false);
  });
  it("requires a moderation reason", () => {
    expect(moderationSchema.safeParse({ userId: idA, action: "ban", reason: "" }).success).toBe(
      false,
    );
  });
});
const url = process.env["SUPABASE_URL"];
const key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
const publicKey = process.env["SUPABASE_PUBLISHABLE_KEY"];
function clientFor(k: string): SupabaseClient<Database> {
  if (!url) throw new Error("Test database required");
  return createClient<Database>(url, k, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        h.set("apikey", k);
        if (k.startsWith("sb_") && h.get("Authorization") === `Bearer ${k}`)
          h.delete("Authorization");
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}
const admin = url && key && publicKey ? clientFor(key) : null;
type Account = {
  id: string;
  email: string;
  password: string;
  token: string;
  client: SupabaseClient<Database>;
};
const accounts: Account[] = [];
let hostA: Account;
let hostB: Account;
let viewer: Account;
let operator: Account;
let roomA = "";
let roomB = "";
let battle = "";
let deadline = "";
let gift = "";
let txId = "";
const giftKey = randomUUID();
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function api(account: Account | null, path: string, body?: unknown) {
  const response = await fetch(`http://localhost:8080/api/public/v1/${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      ...(account ? { Authorization: `Bearer ${account.token}` } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { status: response.status, data: (await response.json()) as Record<string, unknown> };
}
async function scores() {
  if (!admin) throw new Error("Test access required");
  const r = await admin.from("pk_participants").select("user_id,score").eq("battle_id", battle);
  expect(r.error).toBeNull();
  return r.data ?? [];
}
describe.skipIf(!admin)("Phase 3 real server rules", () => {
  beforeAll(async () => {
    if (!admin || !publicKey) throw new Error("Test access required");
    for (const name of ["Phase3 Host A", "Phase3 Host B", "Phase3 Viewer", "Phase3 Test Admin"]) {
      const email = `phase3-${randomUUID()}@example.com`;
      const password = `${randomUUID()}Aa9!`;
      const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      expect(created.error).toBeNull();
      if (!created.data.user) throw new Error("Test account creation failed");
      const client = clientFor(publicKey);
      const signed = await client.auth.signInWithPassword({ email, password });
      expect(signed.error).toBeNull();
      if (!signed.data.session) throw new Error("Test sign-in failed");
      const account = {
        id: created.data.user.id,
        email,
        password,
        token: signed.data.session.access_token,
        client,
      };
      accounts.push(account);
      expect(
        (await admin.from("profiles").update({ display_name: name }).eq("id", account.id)).error,
      ).toBeNull();
    }
    const [a, b, v, o] = accounts;
    if (!a || !b || !v || !o) throw new Error("Fixture missing");
    hostA = a;
    hostB = b;
    viewer = v;
    operator = o;
    expect(
      (
        await admin.from("user_roles").insert([
          { user_id: a.id, role: "host" },
          { user_id: b.id, role: "host" },
          { user_id: o.id, role: "admin" },
        ])
      ).error,
    ).toBeNull();
    const funds = await admin
      .from("wallets")
      .update({ balance: 1000 })
      .eq("user_id", viewer.id)
      .select("id")
      .single();
    expect(funds.error).toBeNull();
    if (!funds.data) throw new Error("Test wallet missing");
    expect(
      (
        await admin.from("wallet_ledger").insert({
          wallet_id: funds.data.id,
          user_id: viewer.id,
          delta: 1000,
          balance_after: 1000,
          reason: "adjustment",
        })
      ).error,
    ).toBeNull();
    const aRoom = await api(hostA, "rooms", { title: "Phase 3 · Host A test room" });
    const bRoom = await api(hostB, "rooms", { title: "Phase 3 · Host B test room" });
    expect(aRoom.status).toBe(201);
    expect(bRoom.status).toBe(201);
    roomA = String(aRoom.data["roomId"]);
    roomB = String(bRoom.data["roomId"]);
    const g = await admin.from("gifts").select("id").eq("name", "Pomegranate").single();
    if (!g.data) throw new Error("Gift missing");
    gift = g.data.id;
    await mkdir("/tmp/browser/phase3", { recursive: true });
    await writeFile(
      "/tmp/browser/phase3/fixture.json",
      JSON.stringify({
        operator: { email: operator.email, password: operator.password, id: operator.id },
        viewer: { token: viewer.token, id: viewer.id },
        hostA: { token: hostA.token, id: hostA.id },
        hostB: { token: hostB.token, id: hostB.id },
        roomA,
        roomB,
        gift,
      }),
      { mode: 0o600 },
    );
  }, 40000);
  afterAll(async () => {
    for (const a of accounts) await a.client.removeAllChannels();
    if (!admin) return;
    const ids = accounts.map((a) => a.id);
    await admin.from("user_roles").delete().in("user_id", ids).eq("role", "admin");
  });
  it("requires authentication for room and battle APIs", async () => {
    expect((await api(null, `rooms?roomId=${roomA}`)).status).toBe(401);
    expect((await api(null, "pk-battles", { roomA, roomB })).status).toBe(401);
  });
  it("rejects a battle created by a non-host viewer", async () => {
    expect((await api(viewer, "pk-battles", { roomA, roomB })).status).toBe(403);
  });
  it("creates exactly two hosts with a 300-second default", async () => {
    if (!admin) throw new Error("Test access required");
    const r = await api(hostA, "pk-battles", { roomA, roomB });
    expect(r.status).toBe(201);
    const id = String(r.data["battleId"]);
    const b = await admin.from("pk_battles").select("starts_at,ends_at").eq("id", id).single();
    if (!b.data?.ends_at || !b.data.starts_at) throw new Error("Battle missing");
    expect(Math.round((Date.parse(b.data.ends_at) - Date.parse(b.data.starts_at)) / 1000)).toBe(
      300,
    );
    const p = await admin.from("pk_participants").select("user_id").eq("battle_id", id);
    expect(p.data?.map((v) => v.user_id).sort()).toEqual([hostA.id, hostB.id].sort());
    expect(
      (await admin.rpc("finish_pk_battle", { _battle_id: id, _stop: true, _actor: operator.id }))
        .error,
    ).toBeNull();
  });
  it("starts a one-minute real timer and rejects overlapping battles", async () => {
    if (!admin) throw new Error("Test access required");
    const r = await api(hostA, "pk-battles", { roomA, roomB, duration: 60 });
    expect(r.status).toBe(201);
    battle = String(r.data["battleId"]);
    const b = await admin.from("pk_battles").select("ends_at").eq("id", battle).single();
    deadline = b.data?.ends_at ?? "";
    expect(deadline).not.toBe("");
    expect((await api(hostA, "pk-battles", { roomA, roomB })).status).toBe(409);
    const path = "/tmp/browser/phase3/battle.json";
    await writeFile(path, JSON.stringify({ battle, deadline }), { mode: 0o600 });
  });
  it("gifts score the receiving host without trusting a client battle identifier", async () => {
    const a = await api(viewer, "gifts/send", {
      recipientId: hostA.id,
      roomId: roomA,
      giftId: gift,
      quantity: 1,
      idempotencyKey: giftKey,
    });
    expect(a.status).toBe(200);
    txId = String(a.data["transactionId"]);
    const b = await api(viewer, "gifts/send", {
      recipientId: hostB.id,
      roomId: roomB,
      giftId: gift,
      quantity: 2,
      idempotencyKey: randomUUID(),
    });
    expect(b.status).toBe(200);
    const p = await scores();
    expect(p.find((v) => v.user_id === hostA.id)?.score).toBe(100);
    expect(p.find((v) => v.user_id === hostB.id)?.score).toBe(200);
  });
  it("gift retry neither charges nor scores twice", async () => {
    if (!admin) throw new Error("Test access required");
    const r = await api(viewer, "gifts/send", {
      recipientId: hostA.id,
      roomId: roomA,
      giftId: gift,
      quantity: 1,
      idempotencyKey: giftKey,
    });
    expect(r.data["transactionId"]).toBe(txId);
    expect((await scores()).find((v) => v.user_id === hostA.id)?.score).toBe(100);
    const w = await admin.from("wallets").select("balance").eq("user_id", viewer.id).single();
    expect(w.data?.balance).toBe(700);
    const events = await admin
      .from("pk_score_events")
      .select("id", { count: "exact", head: true })
      .eq("battle_id", battle);
    expect(events.count).toBe(2);
  });
  it("clients cannot update scores or call privileged scoring RPCs", async () => {
    const r = await viewer.client
      .from("pk_participants")
      .update({ score: 999999 })
      .eq("battle_id", battle);
    expect(r.error).not.toBeNull();
    const f = await viewer.client.rpc("finish_pk_battle", { _battle_id: battle });
    expect(f.error).not.toBeNull();
    expect((await scores()).find((v) => v.user_id === hostB.id)?.score).toBe(200);
  });
  it("cannot award a winner before the deadline", async () => {
    if (!admin) throw new Error("Test access required");
    const f = await admin.rpc("finish_pk_battle", { _battle_id: battle });
    expect(f.data).toBeNull();
    const b = await admin.from("pk_battles").select("status,winner_id").eq("id", battle).single();
    expect(b.data).toEqual({ status: "active", winner_id: null });
  });
  it("viewer count treats repeated joins as one viewer and leave as zero", async () => {
    expect((await api(viewer, "rooms/action", { roomId: roomA, action: "join" })).status).toBe(200);
    expect((await api(viewer, "rooms/action", { roomId: roomA, action: "join" })).status).toBe(200);
    expect((await api(hostA, `rooms?roomId=${roomA}`)).data["viewerCount"]).toBe(1);
    expect((await api(viewer, "rooms/action", { roomId: roomA, action: "leave" })).status).toBe(
      200,
    );
    expect((await api(hostA, `rooms?roomId=${roomA}`)).data["viewerCount"]).toBe(0);
  });
  it("delivers private Realtime chat, viewer and score doorbells", async () => {
    const events: string[] = [];
    await viewer.client.realtime.setAuth(viewer.token);
    const channel = viewer.client
      .channel(`room:${roomA}`, { config: { private: true } })
      .on("broadcast", { event: "changed" }, () => events.push("changed"));
    await new Promise<void>((resolve, reject) => {
      channel.subscribe((s) => {
        if (s === "SUBSCRIBED") resolve();
        if (s === "CHANNEL_ERROR" || s === "TIMED_OUT")
          reject(new Error("Realtime subscription failed"));
      });
      setTimeout(() => reject(new Error("Realtime timed out")), 10000);
    });
    for (const action of ["join", "chat"] as const) {
      const before = events.length;
      expect(
        (
          await api(viewer, "rooms/action", {
            roomId: roomA,
            action,
            ...(action === "chat" ? { body: "Phase 3 live chat verified" } : {}),
          })
        ).status,
      ).toBe(200);
      for (let i = 0; i < 30 && events.length === before; i++) await delay(100);
      expect(events.length).toBeGreaterThan(before);
    }
    const before = events.length;
    expect(
      (
        await api(viewer, "gifts/send", {
          recipientId: hostA.id,
          roomId: roomA,
          giftId: gift,
          quantity: 2,
          idempotencyKey: randomUUID(),
        })
      ).status,
    ).toBe(200);
    for (let i = 0; i < 30 && events.length === before; i++) await delay(100);
    expect(events.length).toBeGreaterThan(before);
    await viewer.client.removeChannel(channel);
  }, 20000);
  it("rejects a second chat message within one second", async () => {
    await delay(1100);
    expect(
      (await api(viewer, "chat", { roomId: roomA, action: "chat", body: "First message" })).status,
    ).toBe(200);
    const r = await api(viewer, "chat", { roomId: roomA, action: "chat", body: "Too soon" });
    expect(r.status).toBe(429);
  });
  it("allows five messages per ten seconds but rejects the sixth across rooms", async () => {
    await delay(10100);
    for (let i = 0; i < 5; i++) {
      const r = await api(viewer, "chat", {
        roomId: roomA,
        action: "chat",
        body: `Allowed ${i + 1}`,
      });
      expect(r.status).toBe(200);
      await delay(1050);
    }
    expect(
      (await api(viewer, "chat", { roomId: roomB, action: "chat", body: "Sixth message" })).status,
    ).toBe(429);
  }, 20000);
  it("only administrators can mute; a mute blocks chat", async () => {
    if (!admin) throw new Error("Test access required");
    const denied = await admin.rpc("moderate_live_user", {
      _actor: viewer.id,
      _target: hostA.id,
      _action: "mute",
      _reason: "Denied test",
      _minutes: 1,
    });
    expect(denied.error?.code).toBe("42501");
    const r = await admin.rpc("moderate_live_user", {
      _actor: operator.id,
      _target: viewer.id,
      _action: "mute",
      _reason: "Phase 3 mute test",
      _minutes: 1,
    });
    expect(r.error).toBeNull();
    expect(
      (await api(viewer, "chat", { roomId: roomA, action: "chat", body: "Muted message" })).status,
    ).toBe(403);
  });
  it("a ban blocks room access and gifts and removes the viewer; lifting it restores access", async () => {
    if (!admin) throw new Error("Test access required");
    expect(
      (
        await admin.rpc("moderate_live_user", {
          _actor: operator.id,
          _target: viewer.id,
          _action: "ban",
          _reason: "Phase 3 ban test",
        })
      ).error,
    ).toBeNull();
    expect((await api(viewer, `rooms?roomId=${roomA}`)).status).toBe(403);
    expect((await api(viewer, "rooms/action", { roomId: roomA, action: "join" })).status).toBe(403);
    const g = await admin.rpc("process_gift", {
      _sender_id: viewer.id,
      _recipient_id: hostA.id,
      _room_id: roomA,
      _gift_id: gift,
      _quantity: 1,
      _idempotency_key: randomUUID(),
    });
    expect(g.error?.code).toBe("42501");
    expect((await api(hostA, `rooms?roomId=${roomA}`)).data["viewerCount"]).toBe(0);
    expect(
      (
        await admin.rpc("moderate_live_user", {
          _actor: operator.id,
          _target: viewer.id,
          _action: "unban",
          _reason: "Phase 3 test complete",
        })
      ).error,
    ).toBeNull();
    expect((await api(viewer, `rooms?roomId=${roomA}`)).status).toBe(200);
  });
  it("automatically completes at the real deadline, stores the winner and never accepts late battle points", async () => {
    if (!admin) throw new Error("Test access required");
    await delay(Math.max(0, Date.parse(deadline) - Date.now()) + 2000);
    let b = await admin
      .from("pk_battles")
      .select("status,result,winner_id,finished_at")
      .eq("id", battle)
      .single();
    for (let i = 0; i < 10 && b.data?.status === "active"; i++) {
      await delay(1000);
      b = await admin
        .from("pk_battles")
        .select("status,result,winner_id,finished_at")
        .eq("id", battle)
        .single();
    }
    expect(b.data?.status).toBe("completed");
    expect(b.data?.result).toBe("winner");
    expect(b.data?.winner_id).toBe(hostA.id);
    expect(b.data?.finished_at).not.toBeNull();
    expect(
      (
        await api(viewer, "gifts/send", {
          recipientId: hostA.id,
          roomId: roomA,
          giftId: gift,
          quantity: 1,
          idempotencyKey: randomUUID(),
          battleId: battle,
        })
      ).status,
    ).toBe(409);
    expect((await scores()).find((v) => v.user_id === hostA.id)?.score).toBe(300);
    expect((await scores()).find((v) => v.user_id === hostB.id)?.score).toBe(200);
  }, 80000);
  it("serializes parallel chat sends so only one message per second is accepted", async () => {
    const results = await Promise.all([
      api(hostB, "chat", { roomId: roomB, action: "chat", body: "Parallel one" }),
      api(hostB, "chat", { roomId: roomB, action: "chat", body: "Parallel two" }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 429]);
  });
  it("excludes abandoned viewer sessions after sixty seconds", async () => {
    if (!admin) throw new Error("Test access required");
    expect((await api(viewer, "rooms/action", { roomId: roomA, action: "join" })).status).toBe(200);
    expect(
      (
        await admin
          .from("live_viewer_sessions")
          .update({ last_seen_at: new Date(Date.now() - 61000).toISOString() })
          .eq("room_id", roomA)
          .eq("user_id", viewer.id)
          .is("left_at", null)
      ).error,
    ).toBeNull();
    expect((await api(hostA, `rooms?roomId=${roomA}`)).data["viewerCount"]).toBe(0);
    expect((await api(viewer, "rooms/action", { roomId: roomA, action: "leave" })).status).toBe(
      200,
    );
  });
  it("records a draw for equal zero scores, without inventing a winner", async () => {
    if (!admin) throw new Error("Test access required");
    const r = await api(hostA, "pk-battles", { roomA, roomB, duration: 60 });
    expect(r.status).toBe(201);
    const id = String(r.data["battleId"]);
    expect(
      (
        await admin
          .from("pk_battles")
          .update({
            starts_at: new Date(Date.now() - 120000).toISOString(),
            ends_at: new Date(Date.now() - 1000).toISOString(),
          })
          .eq("id", id)
      ).error,
    ).toBeNull();
    expect((await admin.rpc("finish_pk_battle", { _battle_id: id })).error).toBeNull();
    const result = await admin
      .from("pk_battles")
      .select("status,result,winner_id")
      .eq("id", id)
      .single();
    expect(result.data).toEqual({ status: "completed", result: "draw", winner_id: null });
  });
});
