import type { SupabaseClient } from "@supabase/supabase-js";
import { publicCardSchema, type CardKind, type PublicCard } from "./public-card";

const TTL_MS = 60_000;
const MAX_ENTRIES = 1000;
const cache = new Map<string, { at: number; card: PublicCard | null }>();

/** Where the public files live (the videos bucket). */
export function storageBase() {
  return String(process.env["SUPABASE_URL"] ?? import.meta.env["VITE_SUPABASE_URL"] ?? "");
}

/**
 * One video, profile or LIVE as anyone may see it (null when it is not public or gone), from the
 * service-only public_card. Answers are kept a minute, so a link shared in a big group that many
 * people (and preview robots) open at once costs one database read.
 */
export async function loadPublicCard(kind: CardKind, id: string): Promise<PublicCard | null> {
  const key = `${kind}:${id}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.card;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const r = await (supabaseAdmin as unknown as SupabaseClient).rpc("public_card", {
    _kind: kind,
    _id: id,
  });
  if (r.error) throw new Error("Unable to load");
  const parsed = r.data ? publicCardSchema.safeParse(r.data) : null;
  const card = parsed?.success ? parsed.data : null;
  if (cache.size >= MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, { at: Date.now(), card });
  return card;
}
