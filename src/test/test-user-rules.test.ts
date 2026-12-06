// @vitest-environment node
import { createClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/integrations/supabase/types";

const url = process.env["SUPABASE_URL"];
const key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
const db =
  url && key
    ? createClient<Database>(url, key, {
        auth: { persistSession: false },
        global: {
          fetch: (input, init) => {
            const headers = new Headers(init?.headers);
            headers.set("apikey", key);
            if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`)
              headers.delete("Authorization");
            return fetch(input, { ...init, headers });
          },
        },
      })
    : null;

describe.skipIf(!db)("Normal-user testing security", () => {
  let userId = "";
  beforeAll(async () => {
    if (!db) throw new Error("Database access required");
    const result = await db.auth.admin.createUser({
      email: `coin-rule-${crypto.randomUUID()}@example.com`,
      password: crypto.randomUUID() + "Aa1!",
      email_confirm: true,
      user_metadata: { display_name: "One-time coin rule tester" },
    });
    if (result.error || !result.data.user) throw new Error("Test account unavailable");
    userId = result.data.user.id;
    // The account remains as evidence because its wallet ledger is append-only.
  });
  it("only the confirmed Outlook account has administrator access", async () => {
    if (!db) throw new Error("Database access required");
    const roles = await db.from("user_roles").select("user_id").eq("role", "admin");
    expect(roles.error).toBeNull();
    expect(roles.data).toHaveLength(1);
    const id = roles.data?.[0]?.user_id;
    if (!id) throw new Error("Admin missing");
    const user = await db.auth.admin.getUserById(id);
    expect(user.data.user?.email?.toLowerCase()).toBe("andam@outlook.com");
    expect(user.data.user?.email_confirmed_at).toBeTruthy();
  });
  it("the Gmail account remains normal and cannot be promoted to admin", async () => {
    if (!db) throw new Error("Database access required");
    const gmail = "89c3286b-90f4-4a68-b5a3-507eed53a8e5";
    const user = await db.auth.admin.getUserById(gmail);
    expect(user.data.user?.email?.toLowerCase()).toBe("andamazhi@gmail.com");
    expect((await db.rpc("has_role", { _user_id: gmail, _role: "admin" })).data).toBe(false);
    expect((await db.rpc("has_role", { _user_id: gmail, _role: "user" })).data).toBe(true);
    const denied = await db.from("user_roles").insert({ user_id: gmail, role: "admin" });
    expect(denied.error?.code).toBe("42501");
  });
  it("grants exactly 100 test coins once even under concurrent retries", async () => {
    if (!db || !userId) throw new Error("Test account unavailable");
    const results = await Promise.all(
      Array.from({ length: 3 }, () => db.rpc("claim_test_coins", { _actor: userId })),
    );
    for (const result of results) {
      expect(result.error).toBeNull();
      expect(result.data).toBe(100);
    }
    const wallet = await db
      .from("wallets")
      .select("balance,test_coins_claimed")
      .eq("user_id", userId)
      .single();
    expect(wallet.data).toEqual({ balance: 100, test_coins_claimed: true });
    const ledger = await db
      .from("wallet_ledger")
      .select("delta,balance_after")
      .eq("user_id", userId)
      .eq("reason", "adjustment");
    expect(ledger.data).toEqual([{ delta: 100, balance_after: 100 }]);
    const profile = await db
      .from("profiles")
      .select("level,total_coins_sent")
      .eq("id", userId)
      .single();
    expect(profile.data).toEqual({ level: 1, total_coins_sent: 0 });
  });
});
