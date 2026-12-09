import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { authenticateAndroid, apiResponse, boundedJson } from "./android-api.server";
import { hostBattleActionSchema, battleSnapshotSchema } from "./phase3-schemas";

function failed(code: string) {
  return apiResponse(
    {
      error:
        code === "42501"
          ? "access_denied"
          : code === "22023"
            ? "action_rejected"
            : "service_unavailable",
    },
    code === "42501" ? 403 : code === "22023" ? 409 : 503,
  );
}
export async function hostBattlePost(request: Request) {
  try {
    const auth = await authenticateAndroid(request);
    if (!auth) return apiResponse({ error: "unauthorized" }, 401);
    let body: unknown;
    try {
      body = await boundedJson(request);
    } catch {
      return apiResponse({ error: "invalid_json" }, 400);
    }
    const parsed = hostBattleActionSchema.safeParse(body);
    if (!parsed.success) return apiResponse({ error: "invalid_input" }, 400);
    const d = parsed.data;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const r = await supabaseAdmin.rpc("pk_host_action", {
      _actor: auth.userId,
      _action: d.action,
      ...("roomId" in d ? { _room: d.roomId } : {}),
      ...("targetRoomId" in d ? { _target_room: d.targetRoomId } : {}),
      ...("battleId" in d ? { _battle: d.battleId } : {}),
      ...("partnerRoomId" in d && d.partnerRoomId ? { _target_room: d.partnerRoomId } : {}),
      ...("format" in d && d.format ? { _format: d.format } : {}),
      ...("inviteId" in d ? { _invite: d.inviteId } : {}),
    });
    if (r.error) return failed(r.error.code);
    return apiResponse(r.data);
  } catch {
    return apiResponse({ error: "service_unavailable" }, 503);
  }
}
export async function hostBattleGet(request: Request) {
  try {
    const auth = await authenticateAndroid(request);
    if (!auth) return apiResponse({ error: "unauthorized" }, 401);
    const params = new URL(request.url).searchParams;
    const raw = params.get("battleId");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (params.get("candidates") === "1") {
      // pk_candidates is newer than the generated types.
      const r = await (supabaseAdmin as unknown as SupabaseClient).rpc("pk_candidates", {
        _actor: auth.userId,
      });
      if (r.error) return failed(r.error.code);
      return apiResponse({ hosts: r.data });
    }
    if (raw) {
      const id = z.uuid().safeParse(raw);
      if (!id.success) return apiResponse({ error: "invalid_input" }, 400);
      const r = await supabaseAdmin.rpc("battle_snapshot", {
        _actor: auth.userId,
        _battle: id.data,
      });
      if (r.error) return failed(r.error.code);
      return apiResponse(battleSnapshotSchema.parse(r.data));
    }
    const r = await supabaseAdmin.rpc("host_battle_inbox", { _actor: auth.userId });
    if (r.error) return failed(r.error.code);
    return apiResponse(r.data);
  } catch {
    return apiResponse({ error: "service_unavailable" }, 503);
  }
}
export async function roomEventsGet(request: Request) {
  try {
    const auth = await authenticateAndroid(request);
    if (!auth) return apiResponse({ error: "unauthorized" }, 401);
    const params = new URL(request.url).searchParams;
    const parsed = z
      .object({
        roomId: z.uuid(),
        after: z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
      })
      .safeParse({ roomId: params.get("roomId"), after: params.get("after") ?? 0 });
    if (!parsed.success) return apiResponse({ error: "invalid_input" }, 400);
    const access = await auth.client.rpc("can_access_live_room", {
      _user_id: auth.userId,
      _room_id: parsed.data.roomId,
    });
    if (access.error) return failed(access.error.code);
    if (!access.data) return failed("42501");
    const r = await auth.client
      .from("live_events")
      .select("id,event_type,battle_id,payload,created_at")
      .eq("room_id", parsed.data.roomId)
      .gt("id", parsed.data.after)
      .order("id")
      .limit(100);
    if (r.error) return failed(r.error.code);
    return apiResponse({ events: r.data, nextCursor: r.data.at(-1)?.id ?? parsed.data.after });
  } catch {
    return apiResponse({ error: "service_unavailable" }, 503);
  }
}
export async function giftsGet(request: Request) {
  try {
    const auth = await authenticateAndroid(request);
    if (!auth) return apiResponse({ error: "unauthorized" }, 401);
    const r = await auth.client
      .from("gifts")
      .select("id,name,coin_cost,rarity,art_key,animation_type")
      .eq("active", true)
      .order("coin_cost")
      .order("id")
      .limit(100);
    if (r.error) return failed(r.error.code);
    return apiResponse({ gifts: r.data });
  } catch {
    return apiResponse({ error: "service_unavailable" }, 503);
  }
}
