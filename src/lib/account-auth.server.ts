import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getRequestHeader } from "@tanstack/react-start/server";
import type {
  AccountLogin,
  AccountRecover,
  AccountSignUp,
  PasswordChange,
} from "./account-auth-schemas";

/**
 * Easier sign-in (no email confirmation, username login, in-app password change).
 * Every public entry is rate limited per address and per account, and never says
 * whether a username or email exists.
 */

const hits = new Map<string, number[]>();

/** True while `key` stays under `max` calls in `windowMs` (counted in this server's memory). */
function allow(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 20000) {
    for (const [k, v] of hits) if (!v.some((t) => now - t < 3600000)) hits.delete(k);
  }
  return true;
}

function clientIp() {
  return (
    getRequestHeader("x-real-ip") ??
    getRequestHeader("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

const TOO_MANY = "Too many tries. Please wait a few minutes and try again.";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  try {
    // The client is made on first use; a missing server setting must not reach the person.
    void supabaseAdmin.auth;
  } catch {
    throw new Error("Sign-in is unavailable. Please try again.");
  }
  return supabaseAdmin as unknown as SupabaseClient;
}

/** A throwaway public client for password sign-in on the server (no stored session). */
function publicClient() {
  const url = process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"];
  const key =
    process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Sign-in is unavailable. Please try again.");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
  });
}

/** Email for a login that is an email already, or a username (with or without "@"). */
async function loginEmail(login: string) {
  const value = login.trim();
  if (value.includes("@") && !value.startsWith("@")) return value.toLowerCase();
  const r = await (await admin()).rpc("account_login_email", { _login: value });
  if (r.error) throw new Error("Sign-in is unavailable. Please try again.");
  return typeof r.data === "string" ? r.data : null;
}

/** Creates an account that can sign in at once: no confirmation email to wait for. */
export async function signUpAccount(data: AccountSignUp) {
  const ip = clientIp();
  if (!allow(`signup:${ip}`, 5, 3600000)) throw new Error(TOO_MANY);
  const db = await admin();
  const created = await db.auth.admin.createUser({
    email: data.email.toLowerCase(),
    password: data.password,
    email_confirm: true,
  });
  if (created.error) {
    const msg = created.error.message.toLowerCase();
    if (msg.includes("already") || msg.includes("registered") || msg.includes("exists"))
      throw new Error(
        "This email already has an account. Sign in, or use Forgot password to set a new one.",
      );
    if (msg.includes("password"))
      throw new Error("Choose a stronger password (at least 8 characters).");
    throw new Error("Unable to create the account. Please try again.");
  }
  return { ok: true as const };
}

/** Signs in with an email or a username; returns the session for the browser to keep. */
export async function signInAccount(data: AccountLogin) {
  const ip = clientIp();
  const login = data.login.trim().toLowerCase();
  if (!allow(`login-ip:${ip}`, 20, 600000) || !allow(`login:${login}`, 10, 900000))
    throw new Error(TOO_MANY);
  const email = await loginEmail(data.login);
  const wrong = "Wrong username, email or password.";
  if (!email) throw new Error(wrong);
  const r = await publicClient().auth.signInWithPassword({ email, password: data.password });
  if (r.error || !r.data.session) {
    if (r.error?.message.toLowerCase().includes("not confirmed")) {
      // Older accounts made before sign-up stopped asking for a confirmation email.
      const db = await admin();
      const id = r.error && (await db.rpc("account_login_id", { _email: email })).data;
      if (typeof id === "string") {
        await db.auth.admin.updateUserById(id, { email_confirm: true });
        const again = await publicClient().auth.signInWithPassword({
          email,
          password: data.password,
        });
        if (again.data.session)
          return {
            access_token: again.data.session.access_token,
            refresh_token: again.data.session.refresh_token,
          };
      }
    }
    throw new Error(wrong);
  }
  return {
    access_token: r.data.session.access_token,
    refresh_token: r.data.session.refresh_token,
  };
}

/** Sends a reset link to the account's email, found from an email or a username. */
export async function recoverAccount(data: AccountRecover) {
  const ip = clientIp();
  const login = data.login.trim().toLowerCase();
  if (!allow(`recover-ip:${ip}`, 6, 3600000) || !allow(`recover:${login}`, 3, 3600000))
    throw new Error(TOO_MANY);
  const email = await loginEmail(data.login);
  // The answer is the same whether or not the account exists.
  if (email)
    await publicClient().auth.resetPasswordForEmail(email, { redirectTo: data.redirectTo });
  return { ok: true as const };
}

export async function passwordStatus(userId: string) {
  const r = await (await admin()).rpc("account_has_password", { _user: userId });
  if (r.error) throw new Error("Unavailable");
  return { hasPassword: r.data === true };
}

/** Sets or changes the caller's password; an existing password must be given first. */
export async function changePassword(userId: string, data: PasswordChange) {
  if (!allow(`password:${userId}`, 8, 900000)) throw new Error(TOO_MANY);
  const db = await admin();
  const has = await db.rpc("account_has_password", { _user: userId });
  if (has.error) throw new Error("Unable to save the password. Please try again.");
  if (has.data === true) {
    const ok = await db.rpc("verify_account_password", {
      _user: userId,
      _password: data.current ?? "",
    });
    if (ok.error) throw new Error("Unable to save the password. Please try again.");
    if (ok.data !== true) throw new Error("Your current password is not right.");
  }
  const r = await db.auth.admin.updateUserById(userId, { password: data.password });
  if (r.error) {
    if (r.error.message.toLowerCase().includes("password"))
      throw new Error("Choose a stronger password (at least 8 characters).");
    throw new Error("Unable to save the password. Please try again.");
  }
  return { ok: true as const, hasPassword: true };
}
