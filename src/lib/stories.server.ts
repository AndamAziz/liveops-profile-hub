import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  followingLiveSchema,
  storyGroupSchema,
  storyViewersSchema,
  type StoryRequest,
} from "./stories-schemas";

let lastSweep = 0;

/** Removes files of stories that expired or were deleted. Runs at most once a minute. */
async function sweep(db: SupabaseClient) {
  if (Date.now() - lastSweep < 60_000) return;
  lastSweep = Date.now();
  const r = await db.rpc("story_sweep", { _limit: 100 });
  const paths = z.array(z.string()).safeParse(r.data);
  if (!r.error && paths.success && paths.data.length)
    await db.storage.from("videos").remove(paths.data);
}

export async function storyOperation(actor: string, data: StoryRequest) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // stories and their functions are newer than the generated types.
  const db = supabaseAdmin as unknown as SupabaseClient;
  if (data.op === "feed") {
    void sweep(db).catch(() => {});
    const r = await db.rpc("story_feed", {
      _actor: actor,
      ...(data.target ? { _target: data.target } : {}),
    });
    if (r.error) throw new Error("Unable to load stories");
    return { groups: z.array(storyGroupSchema).parse(r.data) };
  }
  if (data.op === "live") {
    // following_live is newer than the generated types.
    const r = await db.rpc("following_live", { _actor: actor });
    if (r.error) throw new Error("Unable to load LIVEs");
    return { live: z.array(followingLiveSchema).parse(r.data) };
  }
  if (data.op === "create") {
    if (!data.path.startsWith(`${actor}/stories/`)) throw new Error("Invalid story");
    const r = await db.rpc("story_action", {
      _actor: actor,
      _action: "create",
      _path: data.path,
      _type: data.type,
      _caption: data.caption,
    });
    if (r.error)
      throw new Error(r.error.code === "P0001" ? "Story limit reached" : "Unable to post story");
    return z.object({ id: z.uuid() }).parse(r.data);
  }
  const r = await db.rpc("story_action", { _actor: actor, _action: data.op, _story: data.story });
  if (r.error) throw new Error("Story unavailable");
  if (data.op === "viewers") return storyViewersSchema.parse(r.data);
  if (data.op === "delete") {
    const path = z.object({ path: z.string() }).safeParse(r.data);
    if (path.success) await db.storage.from("videos").remove([path.data.path]);
  }
  return { ok: true };
}
