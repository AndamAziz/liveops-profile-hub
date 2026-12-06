import { z } from "zod";
import { authenticateAndroid, apiResponse, boundedJson } from "./android-api.server";
import {
  battleCreateSchema,
  roomActionSchema,
  roomCreateSchema,
  liveSnapshotSchema,
} from "./phase3-schemas";

function failure(error: { code: string }) {
  if (error.code === "42501") return apiResponse({ error: "access_denied_or_muted" }, 403);
  if (error.code === "P0001")
    return apiResponse({ error: "chat_rate_limit", retryAfterSeconds: 10 }, 429);
  if (error.code === "22023") return apiResponse({ error: "action_rejected" }, 409);
  return apiResponse({ error: "service_unavailable" }, 503);
}
export async function roomGet(request: Request) {
  try {
    const auth = await authenticateAndroid(request);
    if (!auth) return apiResponse({ error: "unauthorized" }, 401);
    const roomId = z.uuid().safeParse(new URL(request.url).searchParams.get("roomId"));
    if (!roomId.success) return apiResponse({ error: "invalid_input" }, 400);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const result = await supabaseAdmin.rpc("live_snapshot", {
      _actor: auth.userId,
      _room: roomId.data,
    });
    if (result.error) return failure(result.error);
    return apiResponse(liveSnapshotSchema.parse(result.data));
  } catch {
    return apiResponse({ error: "service_unavailable" }, 503);
  }
}
export async function roomPost(request: Request) {
  try {
    const auth = await authenticateAndroid(request);
    if (!auth) return apiResponse({ error: "unauthorized" }, 401);
    let body: unknown;
    try {
      body = await boundedJson(request);
    } catch {
      return apiResponse({ error: "invalid_json" }, 400);
    }
    const parsed = roomCreateSchema.safeParse(body);
    if (!parsed.success) return apiResponse({ error: "invalid_input" }, 400);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const result = await supabaseAdmin.rpc("create_live_room", {
      _actor: auth.userId,
      _title: parsed.data.title,
    });
    if (result.error) return failure(result.error);
    return apiResponse({ roomId: result.data }, 201);
  } catch {
    return apiResponse({ error: "service_unavailable" }, 503);
  }
}
export async function roomAction(request: Request) {
  try {
    const auth = await authenticateAndroid(request);
    if (!auth) return apiResponse({ error: "unauthorized" }, 401);
    let body: unknown;
    try {
      body = await boundedJson(request);
    } catch {
      return apiResponse({ error: "invalid_json" }, 400);
    }
    const parsed = roomActionSchema.safeParse(body);
    if (!parsed.success) return apiResponse({ error: "invalid_input" }, 400);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const result = await supabaseAdmin.rpc("live_room_action", {
      _actor: auth.userId,
      _room: parsed.data.roomId,
      _action: parsed.data.action,
      ...(parsed.data.body ? { _body: parsed.data.body } : {}),
    });
    if (result.error) return failure(result.error);
    return apiResponse({ id: result.data });
  } catch {
    return apiResponse({ error: "service_unavailable" }, 503);
  }
}
export async function battlePost(request: Request) {
  try {
    const auth = await authenticateAndroid(request);
    if (!auth) return apiResponse({ error: "unauthorized" }, 401);
    let body: unknown;
    try {
      body = await boundedJson(request);
    } catch {
      return apiResponse({ error: "invalid_json" }, 400);
    }
    const parsed = battleCreateSchema.safeParse(body);
    if (!parsed.success) return apiResponse({ error: "invalid_input" }, 400);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const result = await supabaseAdmin.rpc("create_pk_battle", {
      _actor: auth.userId,
      _room_a: parsed.data.roomA,
      _room_b: parsed.data.roomB,
      _duration: parsed.data.duration,
    });
    if (result.error) return failure(result.error);
    return apiResponse({ battleId: result.data }, 201);
  } catch {
    return apiResponse({ error: "service_unavailable" }, 503);
  }
}
export async function chatGet(request: Request) {
  try {
    const auth = await authenticateAndroid(request);
    if (!auth) return apiResponse({ error: "unauthorized" }, 401);
    const params = new URL(request.url).searchParams;
    const input = z
      .object({ roomId: z.uuid(), before: z.iso.datetime().nullable() })
      .safeParse({ roomId: params.get("roomId"), before: params.get("before") });
    if (!input.success) return apiResponse({ error: "invalid_input" }, 400);
    const access = await auth.client.rpc("can_access_live_room", {
      _user_id: auth.userId,
      _room_id: input.data.roomId,
    });
    if (access.error) return apiResponse({ error: "service_unavailable" }, 503);
    if (!access.data) return apiResponse({ error: "access_denied" }, 403);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let query = supabaseAdmin
      .from("chat_messages")
      .select("id,body,created_at,user_id,profiles(display_name,level)")
      .eq("room_id", input.data.roomId);
    if (input.data.before) query = query.lt("created_at", input.data.before);
    const result = await query.order("created_at", { ascending: false }).order("id").limit(50);
    if (result.error) return apiResponse({ error: "chat_unavailable" }, 503);
    const { badgeForLevel } = await import("./phase2-schemas");
    return apiResponse({
      messages: result.data.map((m) => ({
        id: m.id,
        body: m.body,
        createdAt: m.created_at,
        author: {
          id: m.user_id,
          name: m.profiles?.display_name ?? "",
          level: m.profiles?.level ?? 1,
          badge: badgeForLevel(m.profiles?.level ?? 1),
        },
      })),
    });
  } catch {
    return apiResponse({ error: "service_unavailable" }, 503);
  }
}
