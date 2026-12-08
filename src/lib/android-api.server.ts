import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
export async function authenticateAndroid(request: Request) {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ") || authorization.length > 8192) return null;
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Authentication service unavailable");
  const token = authorization.slice(7);
  const client = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: { Authorization: authorization },
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        headers.set("apikey", key);
        if (headers.get("Authorization") === `Bearer ${key}` && key.startsWith("sb_"))
          headers.delete("Authorization");
        return fetch(input, { ...init, headers });
      },
    },
  });
  // A LIVE makes many quick calls (gift taps, PK score pulls, events): a session verified a
  // moment ago is trusted for a few seconds instead of asking the auth server twice each time.
  const known = verified.get(token);
  if (known && known.until > Date.now()) return { client, userId: known.userId };
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return null;
  const active = await client.from("profiles").select("closed_at").eq("id", data.user.id).single();
  if (active.error || active.data.closed_at) return null;
  remember(token, data.user.id);
  return { client, userId: data.user.id };
}

/** Sessions checked with the auth server (and not closed) in the last VERIFIED_MS. */
const verified = new Map<string, { userId: string; until: number }>();
const VERIFIED_MS = 30_000;
const VERIFIED_MAX = 5000;
function remember(token: string, userId: string) {
  // Never past the token's own expiry.
  let until = Date.now() + VERIFIED_MS;
  try {
    const exp = (
      JSON.parse(atob(token.split(".")[1]!.replace(/-/g, "+").replace(/_/g, "/"))) as {
        exp?: number;
      }
    ).exp;
    if (typeof exp === "number") until = Math.min(until, exp * 1000);
  } catch {
    return;
  }
  if (until <= Date.now()) return;
  if (verified.size >= VERIFIED_MAX) {
    const now = Date.now();
    for (const [key, value] of verified) if (value.until <= now) verified.delete(key);
    while (verified.size >= VERIFIED_MAX) verified.delete(verified.keys().next().value!);
  }
  verified.set(token, { userId, until });
}
export function apiResponse(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Request-Id": crypto.randomUUID(),
      ...(status === 429 ? { "Retry-After": "10" } : {}),
    },
  });
}
export async function boundedJson(request: Request) {
  if (
    request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json"
  )
    throw new Error("JSON required");
  const reader = request.body?.getReader();
  if (!reader) throw new Error("Body required");
  let size = 0;
  const parts: Uint8Array[] = [];
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 8192) {
        await reader.cancel();
        throw new Error("Body too large");
      }
      parts.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const buffer = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) {
    buffer.set(part, offset);
    offset += part.length;
  }
  return JSON.parse(new TextDecoder().decode(buffer)) as unknown;
}
