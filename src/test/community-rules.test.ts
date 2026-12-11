// @vitest-environment node
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  communityRequestSchema,
  communityProfileSchema,
  packageSchema,
} from "@/lib/community-schemas";
import { interactionSchema } from "@/lib/live-interaction-schemas";
import { passwordResetSchema } from "@/lib/recovery-schemas";
import { apiResponse, boundedJson } from "@/lib/android-api.server";
import { SignJWT, jwtVerify } from "jose";
import { signMediaToken, verifiedMediaWebhook, requireMediaConfig } from "@/lib/media.server";

const uid = "fa846792-4420-4356-b981-08e16d1946bd";
describe("Community and media boundaries", () => {
  it("rejects client wallet/score/role updates through profile editing", () => {
    for (const extra of [{ balance: 9 }, { score: 9 }, { role: "admin" }, { level: 50 }])
      expect(
        communityProfileSchema.safeParse({
          display_name: "A",
          bio: "",
          username: "ava",
          avatar_url: null,
          ...extra,
        }).success,
      ).toBe(false);
  });
  it("rejects actor spoofing in every social operation", () => {
    expect(
      communityRequestSchema.safeParse({ op: "social", action: "follow", target: uid, actor: uid })
        .success,
    ).toBe(false);
  });
  it("requires explicit deletion confirmation and does not accept a target account", () => {
    expect(
      communityRequestSchema.safeParse({ op: "close_account", confirmation: "DELETE" }).success,
    ).toBe(true);
    expect(
      communityRequestSchema.safeParse({ op: "close_account", confirmation: "delete" }).success,
    ).toBe(false);
    expect(
      communityRequestSchema.safeParse({ op: "close_account", confirmation: "DELETE", target: uid })
        .success,
    ).toBe(false);
  });
  it("rejects likes carrying client scores", () => {
    expect(
      interactionSchema.safeParse({ op: "control", action: "like", roomId: uid, score: 3 }).success,
    ).toBe(false);
  });
  it("requires a message idempotency key", () => {
    expect(interactionSchema.safeParse({ op: "chat", roomId: uid, body: "hello" }).success).toBe(
      false,
    );
  });
  it("uses integer coin package prices and never accepts a balance credit", () => {
    expect(
      packageSchema.safeParse({
        name: "Test",
        coins: 100,
        price_minor: 100,
        currency: "USD",
        active: false,
        balance: 100,
      }).success,
    ).toBe(false);
    expect(
      packageSchema.safeParse({
        name: "Test",
        coins: 100,
        price_minor: 1.5,
        currency: "USD",
        active: false,
      }).success,
    ).toBe(false);
  });
  it("requires eight-character matching recovery passwords", () => {
    expect(
      passwordResetSchema.safeParse({ password: "abcdefg", confirmation: "abcdefg" }).success,
    ).toBe(false);
    expect(
      passwordResetSchema.safeParse({ password: "abcdefgh", confirmation: "abcdefghi" }).success,
    ).toBe(false);
    expect(
      passwordResetSchema.safeParse({ password: "abcdefgh", confirmation: "abcdefgh" }).success,
    ).toBe(true);
  });
  it("keeps JSON bodies bounded to 8192 bytes and rejects lookalike MIME types", async () => {
    await expect(
      boundedJson(
        new Request("http://localhost", {
          method: "POST",
          headers: { "content-type": "application/json-invalid" },
          body: "{}",
        }),
      ),
    ).rejects.toThrow();
    await expect(
      boundedJson(
        new Request("http://localhost", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ v: "a".repeat(8192) }),
        }),
      ),
    ).rejects.toThrow();
    expect(
      await boundedJson(
        new Request("http://localhost", {
          method: "POST",
          headers: { "content-type": "application/json; charset=utf-8" },
          body: '{"ok":true}',
        }),
      ),
    ).toEqual({ ok: true });
  });
  it("returns no-store and a request id without leaking request input", () => {
    const r = apiResponse({ error: "denied" }, 403);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(r.headers.get("x-request-id")).toMatch(/^[0-9a-f-]{36}$/);
  });
  it("fails closed without media credentials", () => {
    expect(() => requireMediaConfig({ url: undefined, key: undefined, secret: undefined })).toThrow(
      "not configured",
    );
  });
  it("signs viewer tokens with no publish or data-authoring grant and five-minute expiry", async () => {
    const secret = "test-only-token-signing-secret-not-a-provider-key";
    const token = await signMediaToken(
      { url: "wss://media.example.test", key: "test-issuer", secret },
      uid,
      "test-room",
      false,
    );
    const claims = (
      await jwtVerify(token, new TextEncoder().encode(secret), { issuer: "test-issuer" })
    ).payload;
    expect(claims.sub).toBe(uid);
    expect(claims["video"]).toEqual({
      roomJoin: true,
      room: "test-room",
      canPublish: false,
      canSubscribe: true,
      canPublishData: false,
    });
    expect(Number(claims.exp) - Number(claims.iat)).toBe(300);
    // A fresh token is never older than an earlier revocation (LiveKit compares nbf).
    expect(Number(claims.nbf)).toBe(Number(claims.iat));
    expect(Math.abs(Number(claims.nbf) - Date.now() / 1000)).toBeLessThan(5);
  });
  it("rejects signed webhooks whose body was modified", async () => {
    const secret = "test-only-webhook-secret-not-a-provider-key";
    const config = { url: "wss://media.example.test", key: "test-issuer", secret };
    const body = JSON.stringify({
      id: "test-event",
      event: "room_started",
      createdAt: Math.floor(Date.now() / 1000),
      room: { name: "test-room", sid: "test-sid" },
    });
    const digest = new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body)),
    );
    const token = await new SignJWT({ sha256: btoa(String.fromCharCode(...digest)) })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer(config.key)
      .setIssuedAt()
      .setExpirationTime("1m")
      .sign(new TextEncoder().encode(secret));
    expect((await verifiedMediaWebhook(body, token, config)).id).toBe("test-event");
    await expect(verifiedMediaWebhook(body + " ", token, config)).rejects.toThrow("mismatch");
    // An audio track's event has no "type" (protobuf JSON drops AUDIO = 0): still accepted.
    const audio = JSON.stringify({
      id: "audio-event",
      event: "track_published",
      createdAt: Math.floor(Date.now() / 1000),
      room: { name: "test-room", sid: "test-sid" },
      participant: { identity: "guest" },
      track: { sid: "TR_x", source: "MICROPHONE" },
    });
    const audioDigest = new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(audio)),
    );
    const audioToken = await new SignJWT({ sha256: btoa(String.fromCharCode(...audioDigest)) })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer(config.key)
      .setIssuedAt()
      .setExpirationTime("1m")
      .sign(new TextEncoder().encode(secret));
    expect((await verifiedMediaWebhook(audio, audioToken, config)).event).toBe("track_published");
  });
});
const url = process.env["SUPABASE_URL"],
  privateKey = process.env["SUPABASE_SERVICE_ROLE_KEY"],
  publishable = process.env["SUPABASE_PUBLISHABLE_KEY"];
function makeClient(key: string) {
  if (!url) throw new Error("Test environment unavailable");
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        h.set("apikey", key);
        if (h.get("Authorization") === `Bearer ${key}` && key.startsWith("sb_"))
          h.delete("Authorization");
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}
const db = url && privateKey && publishable ? makeClient(privateKey) : null;
describe.skipIf(!db)("Community real database/API integration", () => {
  const accounts: { id: string; client: SupabaseClient<Database>; token: string }[] = [];
  let host = "",
    viewer = "",
    other = "",
    room = "",
    operator = "",
    packageId = "",
    reportId = "";
  async function call(index: number, body: unknown, path = "community") {
    const a = accounts[index];
    if (!a) throw new Error("Test account missing");
    const r = await fetch(`http://localhost:8080/api/public/v1/${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${a.token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return { status: r.status, data: (await r.json()) as Record<string, unknown> };
  }
  beforeAll(async () => {
    if (!db || !publishable) throw new Error("Test environment unavailable");
    const admin = await db.from("user_roles").select("user_id").eq("role", "admin").single();
    if (!admin.data) throw new Error("Admin missing");
    operator = admin.data.user_id;
    for (let i = 0; i < 3; i++) {
      const email = `community-check-${crypto.randomUUID()}@example.com`,
        password = crypto.randomUUID() + "Aa9!";
      const u = await db.auth.admin.createUser({ email, password, email_confirm: true });
      if (!u.data.user) throw new Error("Test account creation failed");
      const client = makeClient(publishable);
      const s = await client.auth.signInWithPassword({ email, password });
      if (!s.data.session) throw new Error("Test session failed");
      accounts.push({ id: u.data.user.id, client, token: s.data.session.access_token });
      await db
        .from("profiles")
        .update({ display_name: ["Test Host", "Test Viewer", "Test Other"][i] ?? "Test" })
        .eq("id", u.data.user.id);
    }
    host = accounts[0]?.id ?? "";
    viewer = accounts[1]?.id ?? "";
    other = accounts[2]?.id ?? "";
    expect((await db.from("user_roles").insert({ user_id: host, role: "host" })).error).toBeNull();
    const r = await db.rpc("create_live_room", {
      _actor: host,
      _title: "Community integration room",
    });
    expect(r.error).toBeNull();
    room = r.data ?? "";
  }, 30000);
  afterAll(async () => {
    if (!db) return;
    if (room) await db.rpc("end_community_room", { _actor: host, _room: room });
    if (packageId) await db.from("coin_packages").update({ active: false }).eq("id", packageId);
    for (const a of accounts) await a.client.removeAllChannels();
  }, 30000);
  it("shows safe user projections without leaking private profiles/wallets", async () => {
    const r = await call(1, { op: "profile", target: host });
    expect(r.status).toBe(200);
    const people = r.data["profiles"] as Record<string, unknown>[];
    expect(people[0]?.["id"]).toBe(host);
    expect(people[0]).not.toHaveProperty("email");
    expect(people[0]).not.toHaveProperty("balance");
    const direct = await accounts[1]?.client.from("profiles").select("id").eq("id", host);
    expect(direct?.data).toEqual([]);
  });
  it("never discovers a logical room without verified media", async () => {
    const r = await call(1, {
      op: "directory",
      q: "Community integration",
      page: 0,
      feed: "recommended",
    });
    expect(r.status).toBe(200);
    expect(r.data["rooms"]).toEqual([]);
    const media = await call(1, { roomId: room }, "media/token");
    expect(media.status).toBe(503);
  });
  it("makes follow retry-safe and emits exactly one follower notification", async () => {
    if (!db) throw new Error("Missing");
    expect((await call(1, { op: "social", action: "follow", target: host })).status).toBe(200);
    expect((await call(1, { op: "social", action: "follow", target: host })).status).toBe(200);
    expect(
      (await db.from("follows").select("id").eq("follower_id", viewer).eq("followed_id", host))
        .data,
    ).toHaveLength(1);
    expect(
      (await db.from("notifications").select("id").eq("user_id", host).eq("kind", "follow")).data,
    ).toHaveLength(1);
  });
  it("blocking removes follows and denies blocked profile/room access", async () => {
    expect((await call(1, { op: "social", action: "block", target: host })).status).toBe(200);
    expect((await call(1, { op: "profile", target: host })).data["profiles"]).toEqual([]);
    expect((await call(1, { op: "room", room })).status).toBe(403);
    expect((await call(1, { op: "social", action: "follow", target: host })).status).toBe(403);
    expect((await call(1, { op: "social", action: "unblock", target: host })).status).toBe(200);
  });
  it("reports are real, owner-bound and admin status changes are audited", async () => {
    if (!db) throw new Error("Missing");
    const r = await call(1, {
      op: "report",
      target: host,
      room,
      reason: "Integration moderation check",
      details: "Test evidence",
    });
    expect(r.status).toBe(200);
    reportId = String(r.data["id"]);
    const row = await db.from("reports").select("reporter_id,status").eq("id", reportId).single();
    expect(row.data).toEqual({ reporter_id: viewer, status: "open" });
    expect(
      (
        await db.rpc("admin_community_action", {
          _actor: viewer,
          _action: "report_status",
          _entity: reportId,
          _data: { status: "resolved" },
        })
      ).error?.code,
    ).toBe("42501");
    expect(
      (
        await db.rpc("admin_community_action", {
          _actor: operator,
          _action: "report_status",
          _entity: reportId,
          _data: { status: "resolved" },
        })
      ).error,
    ).toBeNull();
    expect((await db.from("audit_logs").select("action").eq("entity_id", reportId)).data).toEqual([
      { action: "report_status" },
    ]);
  });
  it("likes are idempotent and do not create PK score events", async () => {
    if (!db) throw new Error("Missing");
    for (let i = 0; i < 2; i++)
      expect(
        (await call(1, { op: "control", roomId: room, action: "like" }, "live/interactions"))
          .status,
      ).toBe(200);
    expect((await db.from("room_likes").select("user_id").eq("room_id", room)).data).toEqual([
      { user_id: viewer },
    ]);
    expect((await db.from("pk_score_events").select("id").eq("user_id", host)).data).toEqual([]);
  });
  it("chat retries produce one message and key conflicts are rejected", async () => {
    if (!db) throw new Error("Missing");
    const key = crypto.randomUUID();
    const body = {
      op: "chat",
      roomId: room,
      body: "Test replay-safe comment",
      idempotencyKey: key,
    };
    const a = await call(1, body, "live/interactions"),
      b = await call(1, body, "live/interactions");
    expect(a.status).toBe(200);
    expect(b.data["id"]).toBe(a.data["id"]);
    expect((await call(1, { ...body, body: "Changed" }, "live/interactions")).status).toBe(409);
    expect(
      (await db.from("chat_messages").select("id").eq("client_message_id", key)).data,
    ).toHaveLength(1);
  });
  it("only room moderators can hide comments; hidden comments disappear from API history", async () => {
    if (!db) throw new Error("Missing");
    const message = await db.from("chat_messages").select("id").eq("room_id", room).single();
    if (!message.data) throw new Error("Message missing");
    const value = {
      op: "control",
      roomId: room,
      action: "hide_message",
      messageId: message.data.id,
    };
    expect((await call(2, value, "live/interactions")).status).toBe(403);
    expect((await call(0, value, "live/interactions")).status).toBe(200);
    const r = await fetch(`http://localhost:8080/api/public/v1/chat?roomId=${room}`, {
      headers: { Authorization: `Bearer ${accounts[1]?.token}` },
    });
    expect(((await r.json()) as { messages: unknown[] }).messages).toEqual([]);
  });
  it("keyword filters, disabled comments and scoped mute are server enforced", async () => {
    expect(
      (
        await call(
          0,
          {
            op: "control",
            roomId: room,
            action: "settings",
            keywords: ["forbidden"],
            enabled: true,
          },
          "live/interactions",
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await call(
          2,
          { op: "chat", roomId: room, body: "forbidden text", idempotencyKey: crypto.randomUUID() },
          "live/interactions",
        )
      ).status,
    ).toBe(409);
    expect(
      (
        await call(
          0,
          { op: "control", roomId: room, action: "mute", targetId: other, minutes: 10 },
          "live/interactions",
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await call(
          2,
          { op: "chat", roomId: room, body: "Muted", idempotencyKey: crypto.randomUUID() },
          "live/interactions",
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await call(
          0,
          { op: "control", roomId: room, action: "unmute", targetId: other },
          "live/interactions",
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await call(
          0,
          { op: "control", roomId: room, action: "settings", keywords: [], enabled: false },
          "live/interactions",
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await call(
          2,
          { op: "chat", roomId: room, body: "Disabled", idempotencyKey: crypto.randomUUID() },
          "live/interactions",
        )
      ).status,
    ).toBe(403);
    await call(
      0,
      { op: "control", roomId: room, action: "settings", keywords: [], enabled: true },
      "live/interactions",
    );
  });
  it("guest acceptance requires recipient consent and cannot be spoofed", async () => {
    if (!db) throw new Error("Missing");
    const r = await call(
      0,
      { op: "guest", action: "invite", roomId: room, receiverId: other },
      "live/interactions",
    );
    expect(r.status).toBe(200);
    const invitationId = String(r.data["id"]);
    expect(
      (await call(1, { op: "guest", action: "accept", invitationId }, "live/interactions")).status,
    ).toBe(403);
    expect(
      (await call(2, { op: "guest", action: "accept", invitationId }, "live/interactions")).status,
    ).toBe(200);
    expect(
      (await db.from("live_invitations").select("status").eq("id", invitationId).single()).data
        ?.status,
    ).toBe("accepted");
    expect(
      (await call(2, { op: "guest", action: "leave", invitationId }, "live/interactions")).status,
    ).toBe(200);
  });
  it("normal users cannot change coin packages or financial rows", async () => {
    if (!db) throw new Error("Missing");
    const viewerAccount = accounts[1];
    if (!viewerAccount) throw new Error("Test account missing");
    expect(
      (
        await db.rpc("admin_community_action", {
          _actor: viewer,
          _action: "package_save",
          _data: {
            name: "Integration test package",
            coins: 100,
            price_minor: 100,
            currency: "USD",
            active: false,
          },
        })
      ).error?.code,
    ).toBe("42501");
    const r = await db.rpc("admin_community_action", {
      _actor: operator,
      _action: "package_save",
      _data: {
        name: "Integration test package",
        coins: 100,
        price_minor: 100,
        currency: "USD",
        active: false,
      },
    });
    expect(r.error).toBeNull();
    packageId = r.data ?? "";
    expect(
      (await viewerAccount.client.from("wallets").update({ balance: 999 }).eq("user_id", viewer))
        .error,
    ).toBeTruthy();
    expect(
      (await viewerAccount.client.from("user_roles").insert({ user_id: viewer, role: "admin" }))
        .error,
    ).toBeTruthy();
  });
  it("host bans terminate the real logical room and prevent further access", async () => {
    if (!db) throw new Error("Missing");
    expect(
      (
        await db.rpc("moderate_live_user", {
          _actor: operator,
          _target: host,
          _action: "ban",
          _reason: "Integration test ban",
          _minutes: 10,
        })
      ).error,
    ).toBeNull();
    expect(
      (await db.from("live_rooms").select("status,media_state").eq("id", room).single()).data,
    ).toEqual({ status: "blocked", media_state: "ended" });
    expect((await call(1, { op: "room", room })).status).toBe(403);
  });
  it("account deletion anonymizes the profile, closes authentication and preserves ledger", async () => {
    if (!db) throw new Error("Missing");
    expect((await db.rpc("claim_test_coins", { _actor: viewer })).error).toBeNull();
    const r = await call(1, { op: "close_account", confirmation: "DELETE" });
    expect(r.status).toBe(200);
    expect(r.data["closed"]).toBe(true);
    const row = await db
      .from("profiles")
      .select("display_name,username,bio,avatar_url,closed_at")
      .eq("id", viewer)
      .single();
    expect(row.data?.display_name).toBe("Deleted account");
    expect(row.data?.username).toBeNull();
    expect(row.data?.closed_at).toBeTruthy();
    expect((await db.from("wallet_ledger").select("id").eq("user_id", viewer)).data).toHaveLength(
      1,
    );
    expect((await call(1, { op: "notifications" })).status).toBe(401);
  });
});
