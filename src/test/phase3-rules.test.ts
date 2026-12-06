// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { hostBattleActionSchema, battleSettingsSchema, liveEventNames } from "@/lib/phase3-schemas";
import { giftEditSchema } from "@/lib/phase2-schemas";
import { mkdir, writeFile } from "node:fs/promises";
const url = process.env["SUPABASE_URL"],
  key = process.env["SUPABASE_SERVICE_ROLE_KEY"],
  pub = process.env["SUPABASE_PUBLISHABLE_KEY"];
function client(k: string) {
  if (!url) throw new Error("Test access required");
  return createClient<Database>(url, k, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (i, o) => {
        const h = new Headers(o?.headers);
        h.set("apikey", k);
        if (k.startsWith("sb_") && h.get("Authorization") === `Bearer ${k}`)
          h.delete("Authorization");
        return fetch(i, { ...o, headers: h });
      },
    },
  });
}
const db = url && key && pub ? client(key) : null;
type Account = {
  id: string;
  email: string;
  password: string;
  token: string;
  client: SupabaseClient<Database>;
};
const accounts: Account[] = [];
let a: Account, b: Account;
let roomA = "",
  roomB = "",
  battle = "",
  deadline = "",
  lapEnd = "",
  operator = "";
let original: { battle_seconds: number; victory_seconds: number; booster_enabled: boolean } | null =
  null;
const gifts = new Map<string, string>();
const events: string[] = [];
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function api(user: Account | null, path: string, body?: unknown) {
  let r = await fetch(`http://localhost:8080/api/public/v1/${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      ...(user ? { Authorization: `Bearer ${user.token}` } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  // Long timed tests and browser checks can expire/revoke a fixture session.
  // Reauthenticate the test fixture, never weaken the production token check.
  if (r.status === 401 && user) {
    const login = await user.client.auth.signInWithPassword({
      email: user.email,
      password: user.password,
    });
    if (!login.data.session) throw new Error("Fixture reauthentication failed");
    user.token = login.data.session.access_token;
    r = await fetch(`http://localhost:8080/api/public/v1/${path}`, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: `Bearer ${user.token}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  }
  return { status: r.status, data: (await r.json()) as Record<string, unknown> };
}
function viewer(i: number) {
  const v = accounts[i + 2];
  if (!v) throw new Error("Viewer missing");
  return v;
}
async function row(id = battle) {
  if (!db) throw new Error("Database missing");
  const r = await db.from("pk_battles").select("*").eq("id", id).single();
  expect(r.error).toBeNull();
  if (!r.data) throw new Error("Battle missing");
  return r.data;
}
async function gift(
  user: Account,
  host: Account,
  room: string,
  name: string,
  key = crypto.randomUUID(),
  battleId?: string,
) {
  const id = gifts.get(name);
  if (!id) throw new Error("Gift missing");
  return api(user, "gifts/send", {
    recipientId: host.id,
    roomId: room,
    giftId: id,
    quantity: 1,
    idempotencyKey: key,
    ...(battleId ? { battleId } : {}),
  });
}
async function stop(id: string) {
  if (!db) throw new Error("Database missing");
  expect(
    (await db.rpc("finish_pk_battle", { _battle_id: id, _stop: true, _actor: operator })).error,
  ).toBeNull();
}
async function invite() {
  const r = await api(a, "pk-battles", { action: "invite", roomId: roomA, targetRoomId: roomB });
  expect(r.status).toBe(200);
  return String(r.data["battleId"]);
}
describe("Phase 3 corrected input boundaries", () => {
  it("rejects client scores and timer overrides on host invitations", () => {
    const value = {
      action: "invite",
      roomId: crypto.randomUUID(),
      targetRoomId: crypto.randomUUID(),
    };
    expect(hostBattleActionSchema.safeParse(value).success).toBe(true);
    for (const extra of [{ score: 99 }, { duration: 1 }, { booster_enabled: true }])
      expect(hostBattleActionSchema.safeParse({ ...value, ...extra }).success).toBe(false);
  });
  it("accepts the requested 300-second battle and 60-second lap settings", () => {
    expect(
      battleSettingsSchema.parse({
        battle_seconds: 300,
        victory_seconds: 60,
        booster_enabled: false,
      }),
    ).toEqual({ battle_seconds: 300, victory_seconds: 60, booster_enabled: false });
  });
  it("accepts exactly the three gift animation sizes", () => {
    for (const animation_type of ["small", "medium", "fullscreen"])
      expect(
        giftEditSchema.safeParse({
          name: "Test",
          coin_cost: 1,
          rarity: "common",
          art_key: "gift",
          active: true,
          animation_type,
        }).success,
      ).toBe(true);
    expect(
      giftEditSchema.safeParse({
        name: "Test",
        coin_cost: 1,
        rarity: "common",
        art_key: "gift",
        active: true,
        animation_type: "large",
      }).success,
    ).toBe(false);
  });
});
describe.skipIf(!db)("Phase 3 corrected real server flow", () => {
  beforeAll(async () => {
    if (!db || !pub) throw new Error("Database missing");
    const settings = await db
      .from("battle_settings")
      .select("battle_seconds,victory_seconds,booster_enabled")
      .single();
    if (!settings.data) throw new Error("Settings missing");
    original = settings.data;
    const roles = await db.from("user_roles").select("user_id").eq("role", "admin").single();
    if (!roles.data) throw new Error("Admin missing");
    operator = roles.data.user_id;
    for (const name of [
      "Corrected Host A",
      "Corrected Host B",
      "Supporter One",
      "Supporter Two",
      "Supporter Three",
      "Supporter Four",
    ]) {
      const email = `pk-fix-${crypto.randomUUID()}@example.com`,
        password = crypto.randomUUID() + "Aa9!";
      const created = await db.auth.admin.createUser({ email, password, email_confirm: true });
      if (!created.data.user) throw new Error("Test account failed");
      const c = client(pub),
        login = await c.auth.signInWithPassword({ email, password });
      if (!login.data.session) throw new Error("Test login failed");
      const account = {
        id: created.data.user.id,
        email,
        password,
        token: login.data.session.access_token,
        client: c,
      };
      accounts.push(account);
      expect(
        (await db.from("profiles").update({ display_name: name }).eq("id", account.id)).error,
      ).toBeNull();
      if (name.startsWith("Corrected"))
        expect(
          (await db.from("user_roles").insert({ user_id: account.id, role: "host" })).error,
        ).toBeNull();
      else {
        const w = await db
          .from("wallets")
          .update({ balance: 1000 })
          .eq("user_id", account.id)
          .select("id")
          .single();
        if (!w.data) throw new Error("Wallet missing");
        expect(
          (
            await db.from("wallet_ledger").insert({
              wallet_id: w.data.id,
              user_id: account.id,
              delta: 1000,
              balance_after: 1000,
              reason: "adjustment",
            })
          ).error,
        ).toBeNull();
      }
    }
    const aa = accounts[0],
      bb = accounts[1];
    if (!aa || !bb) throw new Error("Hosts missing");
    a = aa;
    b = bb;
    const ra = await api(a, "rooms", { title: "Corrected PK · Host A" }),
      rb = await api(b, "rooms", { title: "Corrected PK · Host B" });
    expect(ra.status).toBe(201);
    expect(rb.status).toBe(201);
    roomA = String(ra.data["roomId"]);
    roomB = String(rb.data["roomId"]);
    const gs = await db.from("gifts").select("id,name").eq("active", true);
    for (const g of gs.data ?? []) gifts.set(g.name, g.id);
    await mkdir("/tmp/browser/phase3-fix", { recursive: true });
    await writeFile(
      "/tmp/browser/phase3-fix/fixture.json",
      JSON.stringify({
        a: { email: a.email, password: a.password },
        b: { email: b.email, password: b.password },
        roomA,
        roomB,
      }),
      { mode: 0o600 },
    );
  }, 30000);
  afterAll(async () => {
    if (!db) return;
    for (const u of accounts) await u.client.removeAllChannels();
    if (original) await db.from("battle_settings").update(original).eq("singleton", true);
    const ids = accounts.map((u) => u.id);
    await db
      .from("live_rooms")
      .update({ status: "ended", ended_at: new Date().toISOString() })
      .in("host_id", ids);
    await db
      .from("live_viewer_sessions")
      .update({ left_at: new Date().toISOString() })
      .in("user_id", ids)
      .is("left_at", null);
  }, 20000);
  it("rejects unauthenticated battle actions and the old direct-create body", async () => {
    expect(
      (await api(null, "pk-battles", { action: "invite", roomId: roomA, targetRoomId: roomB }))
        .status,
    ).toBe(401);
    expect((await api(a, "pk-battles", { roomA, roomB })).status).toBe(400);
  });
  it("blocks non-host invitations and direct creation even by admin identity", async () => {
    expect(
      (await api(viewer(0), "pk-battles", { action: "invite", roomId: roomA, targetRoomId: roomB }))
        .status,
    ).toBe(403);
    if (!db) throw new Error("Missing");
    expect(
      (await db.rpc("create_pk_battle", { _actor: operator, _room_a: roomA, _room_b: roomB })).error
        ?.code,
    ).toBe("42501");
    expect(
      (
        await db.rpc("pk_host_action", {
          _actor: operator,
          _action: "invite",
          _room: roomA,
          _target_room: roomB,
        })
      ).error?.code,
    ).toBe("42501");
  });
  it("lets only the invited host decline and releases both hosts", async () => {
    const id = await invite();
    expect((await api(a, "pk-battles", { action: "accept", battleId: id })).status).toBe(403);
    expect((await api(viewer(0), "pk-battles", { action: "accept", battleId: id })).status).toBe(
      403,
    );
    expect((await api(b, "pk-battles", { action: "decline", battleId: id })).status).toBe(200);
    expect((await row(id)).phase).toBe("declined");
  });
  it("pairs random queue hosts into an invitation that still requires acceptance", async () => {
    expect(
      (await api(a, "pk-battles", { action: "queue_join", roomId: roomA })).data["queued"],
    ).toBe(true);
    const r = await api(b, "pk-battles", { action: "queue_join", roomId: roomB });
    expect(r.status).toBe(200);
    const id = String(r.data["battleId"]);
    expect((await row(id)).phase).toBe("invited");
    expect((await api(a, "pk-battles", { action: "decline", battleId: id })).status).toBe(200);
    expect((await api(a, "pk-battles", { action: "queue_leave" })).status).toBe(200);
  });
  it("receives private named room events and snapshots the approved settings", async () => {
    if (!db) throw new Error("Missing");
    const v = viewer(0);
    await v.client.realtime.setAuth(v.token);
    const c = v.client.channel(`room:${roomA}`, { config: { private: true } });
    for (const e of liveEventNames) c.on("broadcast", { event: e }, () => events.push(e));
    await new Promise<void>((resolve, reject) => {
      c.subscribe((s) => {
        if (s === "SUBSCRIBED") resolve();
        if (s === "CHANNEL_ERROR" || s === "TIMED_OUT") reject(new Error("Realtime failed"));
      });
      setTimeout(() => reject(new Error("Realtime timeout")), 10000);
    });
    expect(
      (
        await db
          .from("battle_settings")
          .update({ battle_seconds: 300, victory_seconds: 60, booster_enabled: true })
          .eq("singleton", true)
      ).error,
    ).toBeNull();
    battle = await invite();
    expect((await row()).booster_enabled).toBe(true);
    expect(
      (
        await db
          .from("battle_settings")
          .update({ battle_seconds: 300, victory_seconds: 60, booster_enabled: false })
          .eq("singleton", true)
      ).error,
    ).toBeNull();
    const accepted = await api(b, "pk-battles", { action: "accept", battleId: battle });
    expect(accepted.status).toBe(200);
    const r = await row();
    expect(r.phase).toBe("countdown");
    if (!r.starts_at || !r.ends_at || !r.victory_ends_at || !r.accepted_at)
      throw new Error("Dates missing");
    deadline = r.ends_at;
    lapEnd = r.victory_ends_at;
    expect(Date.parse(r.starts_at) - Date.parse(r.accepted_at)).toBe(3000);
    expect(Date.parse(r.ends_at) - Date.parse(r.starts_at)).toBe(300000);
    expect(Date.parse(r.victory_ends_at) - Date.parse(r.ends_at)).toBe(60000);
    await writeFile(
      "/tmp/browser/phase3-fix/battle.json",
      JSON.stringify({ battle, roomA, roomB, deadline, lapEnd }),
    );
    expect((await gift(v, a, roomA, "Rose Petal")).status).toBe(200);
    expect(
      (
        await db
          .from("pk_participants")
          .select("score")
          .eq("battle_id", battle)
          .eq("user_id", a.id)
          .single()
      ).data?.score,
    ).toBe(0);
  });
  it("starts automatically after three seconds without client finalization", async () => {
    await pause(4200);
    expect((await row()).phase).toBe("active");
    expect(events).toContain("battle_started");
    expect((await api(b, "pk-battles", { action: "accept", battleId: battle })).status).toBe(200);
    expect(
      (await api(a, "pk-battles", { action: "invite", roomId: roomA, targetRoomId: roomB })).status,
    ).toBe(409);
  });
  it("scores each host’s first gift x3, all subsequent gifts x1 and retries only once", async () => {
    if (!db) throw new Error("Missing");
    const key = crypto.randomUUID(),
      r = await gift(viewer(0), a, roomA, "Pomegranate", key);
    expect(r.status).toBe(200);
    expect((await gift(viewer(0), a, roomA, "Pomegranate", key)).data["transactionId"]).toBe(
      r.data["transactionId"],
    );
    for (const [index, name] of [
      [1, "Newroz Fire"],
      [2, "Daf Drum"],
      [3, "Rose Petal"],
    ] as const)
      expect((await gift(viewer(index), a, roomA, name)).status).toBe(200);
    expect((await gift(viewer(1), b, roomB, "Pomegranate")).status).toBe(200);
    expect((await gift(viewer(0), b, roomB, "Daf Drum")).status).toBe(200);
    const scores = await db.from("pk_participants").select("user_id,score").eq("battle_id", battle);
    expect(scores.data?.find((p) => p.user_id === a.id)?.score).toBe(361);
    expect(scores.data?.find((p) => p.user_id === b.id)?.score).toBe(310);
  });
  it("returns exactly the top three supporters of each host ranked by server points", async () => {
    const r = await api(viewer(0), `pk-battles?battleId=${battle}`);
    expect(r.status).toBe(200);
    const ps = r.data["participants"] as {
      user_id: string;
      top_supporters: { user_id: string; points: number; badge_tier: string }[];
    }[];
    expect(ps.find((p) => p.user_id === a.id)?.top_supporters.map((s) => s.points)).toEqual([
      300, 50, 10,
    ]);
    expect(ps.find((p) => p.user_id === b.id)?.top_supporters.map((s) => s.points)).toEqual([
      300, 10,
    ]);
  });
  it("delivers all live scoring/supporter and gift event names, without wallet rows", async () => {
    await pause(1200);
    for (const name of [
      "battle_invited",
      "battle_accepted",
      "battle_started",
      "score_updated",
      "supporters_updated",
      "gift_sent",
    ])
      expect(events).toContain(name);
    const r = await api(viewer(1), `rooms/events?roomId=${roomA}&after=0`);
    expect(r.status).toBe(200);
    const es = r.data["events"] as { event_type: string; payload: Record<string, unknown> }[];
    const g = es.find((e) => e.event_type === "gift_sent");
    expect(g?.payload["animationType"]).toBe("small");
    expect(g?.payload).not.toHaveProperty("balance");
    expect(g?.payload).not.toHaveProperty("total_coins");
    expect(g?.payload["badgeTier"]).toBe("bronze");
  });
  it("exposes catalog animation sizes and includes level/badge tier in chat", async () => {
    const catalog = await api(viewer(0), "gifts");
    expect(catalog.status).toBe(200);
    const gs = catalog.data["gifts"] as { name: string; animation_type: string }[];
    expect(gs.find((g) => g.name === "Rose Petal")?.animation_type).toBe("small");
    expect(gs.find((g) => g.name === "Pomegranate")?.animation_type).toBe("medium");
    expect(gs.find((g) => g.name === "Kurdistan Castle")?.animation_type).toBe("fullscreen");
    expect(
      (
        await api(viewer(0), "chat", {
          action: "chat",
          roomId: roomA,
          body: "Kurd Tik level badge verified",
        })
      ).status,
    ).toBe(200);
    const chat = await api(viewer(0), `chat?roomId=${roomA}`);
    const messages = chat.data["messages"] as { author: { level: number; badgeTier: string } }[];
    expect(messages[0]?.author.level).toBe(2);
    expect(messages[0]?.author.badgeTier).toBe("bronze");
  });
  it("denies client score writes, RPC scoring, settings edits and event spoofing", async () => {
    const v = viewer(0);
    expect(
      (await v.client.from("pk_participants").update({ score: 9999 }).eq("battle_id", battle))
        .error,
    ).not.toBeNull();
    expect((await v.client.rpc("finish_pk_battle", { _battle_id: battle })).error).not.toBeNull();
    expect(
      (
        await v.client
          .from("battle_settings")
          .update({ booster_enabled: true })
          .eq("singleton", true)
          .select()
      ).data,
    ).toEqual([]);
    expect(
      (
        await v.client
          .from("live_events")
          .insert({ room_id: roomA, event_type: "score_updated", payload: { score: 999 } })
      ).error,
    ).not.toBeNull();
    if (!db) throw new Error("Missing");
    expect(
      (await db.rpc("finish_pk_battle", { _battle_id: battle, _stop: true, _actor: v.id })).error
        ?.code,
    ).toBe("42501");
  });
  it("keeps server winner null before deadline and viewer counts deduplicated", async () => {
    if (!db) throw new Error("Missing");
    expect((await db.rpc("finish_pk_battle", { _battle_id: battle })).data).toBeNull();
    expect((await api(viewer(0), "rooms/action", { action: "join", roomId: roomA })).status).toBe(
      200,
    );
    expect((await api(viewer(0), "rooms/action", { action: "join", roomId: roomA })).status).toBe(
      200,
    );
    expect((await api(viewer(0), `rooms?roomId=${roomA}`)).data["viewerCount"]).toBe(1);
  });
  it("enforces one message/second and five/ten seconds across rooms", async () => {
    await pause(1100);
    expect(
      (await api(viewer(3), "chat", { action: "chat", roomId: roomA, body: "One" })).status,
    ).toBe(200);
    expect(
      (await api(viewer(3), "chat", { action: "chat", roomId: roomB, body: "Too soon" })).status,
    ).toBe(429);
    for (let i = 0; i < 4; i++) {
      await pause(1050);
      expect(
        (await api(viewer(3), "chat", { action: "chat", roomId: roomA, body: `Next ${i}` })).status,
      ).toBe(200);
    }
    await pause(1050);
    expect(
      (await api(viewer(3), "chat", { action: "chat", roomId: roomB, body: "Sixth" })).status,
    ).toBe(429);
  }, 10000);
  it("automatically enters victory lap after five real minutes, freezes score, then ends after sixty seconds", async () => {
    await pause(Math.max(0, Date.parse(deadline) - Date.now()) + 1500);
    const r = await row();
    expect(r.phase).toBe("victory_lap");
    expect(r.result).toBe("winner");
    expect(r.winner_id).toBe(a.id);
    expect(events).toContain("victory_lap_started");
    expect(
      (await gift(viewer(0), a, roomA, "Rose Petal", crypto.randomUUID(), battle)).status,
    ).toBe(409);
    expect((await gift(viewer(0), a, roomA, "Rose Petal")).status).toBe(200);
    if (!db) throw new Error("Missing");
    expect(
      (
        await db
          .from("pk_participants")
          .select("score")
          .eq("battle_id", battle)
          .eq("user_id", a.id)
          .single()
      ).data?.score,
    ).toBe(361);
    expect((await api(a, "pk-battles", { action: "queue_join", roomId: roomA })).status).toBe(409);
    await pause(Math.max(0, Date.parse(lapEnd) - Date.now()) + 1500);
    const end = await row();
    expect(end.phase).toBe("ended");
    expect(end.winner_id).toBe(a.id);
    expect(end.finished_at).not.toBeNull();
    expect(events).toContain("battle_ended");
    await writeFile(
      "/tmp/browser/phase3-fix/result.json",
      JSON.stringify({
        battle,
        scoreA: 361,
        scoreB: 310,
        result: "Host A wins",
        countdownSeconds: 3,
        battleSeconds: 300,
        victorySeconds: 60,
        events: [...new Set(events)],
      }),
    );
  }, 380000);
  it("with booster off first gifts score x1 and equal scores yield a draw", async () => {
    if (!db) throw new Error("Missing");
    const id = await invite();
    expect((await row(id)).booster_enabled).toBe(false);
    expect((await api(b, "pk-battles", { action: "accept", battleId: id })).status).toBe(200);
    await pause(4100);
    expect((await gift(viewer(0), a, roomA, "Rose Petal")).status).toBe(200);
    expect((await gift(viewer(1), b, roomB, "Rose Petal")).status).toBe(200);
    const scores = await db.from("pk_participants").select("score").eq("battle_id", id);
    expect(scores.data?.map((s) => s.score)).toEqual([1, 1]);
    expect(
      (
        await db
          .from("pk_battles")
          .update({
            starts_at: new Date(Date.now() - 301000).toISOString(),
            ends_at: new Date(Date.now() - 1000).toISOString(),
            victory_ends_at: new Date(Date.now() + 30000).toISOString(),
          })
          .eq("id", id)
      ).error,
    ).toBeNull();
    expect((await db.rpc("finish_pk_battle", { _battle_id: id })).error).toBeNull();
    expect((await row(id)).result).toBe("draw");
    expect((await row(id)).winner_id).toBeNull();
    await stop(id);
  }, 15000);
  it("allows admin stop during countdown without awarding a premature winner", async () => {
    const id = await invite();
    expect((await api(b, "pk-battles", { action: "accept", battleId: id })).status).toBe(200);
    await stop(id);
    const r = await row(id);
    expect(r.phase).toBe("stopped");
    expect(r.winner_id).toBeNull();
  });
  it("expires unanswered invitations and rejects acceptance after expiry", async () => {
    if (!db) throw new Error("Database missing");
    const id = await invite();
    expect(
      (
        await db
          .from("pk_battles")
          .update({ invitation_expires_at: new Date(Date.now() - 1000).toISOString() })
          .eq("id", id)
      ).error,
    ).toBeNull();
    expect((await api(b, "pk-battles", { action: "accept", battleId: id })).status).toBe(409);
    expect((await db.rpc("finish_pk_battle", { _battle_id: id })).error).toBeNull();
    expect((await row(id)).phase).toBe("expired");
  });
  it("preserves admin-only mute and ban protections for chat and room events", async () => {
    if (!db) throw new Error("Database missing");
    const v = viewer(3);
    expect(
      (
        await db.rpc("moderate_live_user", {
          _actor: v.id,
          _target: a.id,
          _action: "mute",
          _reason: "Denied test",
        })
      ).error?.code,
    ).toBe("42501");
    expect(
      (
        await db.rpc("moderate_live_user", {
          _actor: operator,
          _target: v.id,
          _action: "mute",
          _reason: "Corrected flow mute test",
          _minutes: 1,
        })
      ).error,
    ).toBeNull();
    expect((await api(v, "chat", { action: "chat", roomId: roomA, body: "Muted" })).status).toBe(
      403,
    );
    expect(
      (
        await db.rpc("moderate_live_user", {
          _actor: operator,
          _target: v.id,
          _action: "ban",
          _reason: "Corrected flow ban test",
        })
      ).error,
    ).toBeNull();
    expect((await api(v, `rooms/events?roomId=${roomA}&after=0`)).status).toBe(403);
    expect((await api(v, `rooms?roomId=${roomA}`)).status).toBe(403);
    expect(
      (
        await db.rpc("process_gift", {
          _sender_id: v.id,
          _recipient_id: a.id,
          _room_id: roomA,
          _gift_id: gifts.get("Rose Petal") ?? "",
          _quantity: 1,
          _idempotency_key: crypto.randomUUID(),
        })
      ).error?.code,
    ).toBe("42501");
    expect(
      (
        await db.rpc("moderate_live_user", {
          _actor: operator,
          _target: v.id,
          _action: "unban",
          _reason: "Test complete",
        })
      ).error,
    ).toBeNull();
    expect((await api(v, `rooms?roomId=${roomA}`)).status).toBe(200);
  });
});
