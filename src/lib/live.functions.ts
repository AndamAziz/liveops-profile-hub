import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { adminAccess } from "./admin-data.functions";
import { listSchema } from "./phase2-schemas";
import {
  battleCreateSchema,
  liveSnapshotSchema,
  moderationSchema,
  stopBattleSchema,
} from "./phase3-schemas";

export const listLiveRooms = createServerFn({ method: "POST" })
  .middleware([adminAccess])
  .inputValidator(listSchema)
  .handler(async ({ context, data }) => {
    let query = context.supabase
      .from("live_rooms")
      .select("id,title,status,host_id,started_at,created_at,profiles(display_name,level)", {
        count: "exact",
      });
    if (data.q) query = query.ilike("title", `%${data.q.replace(/[\\%_]/g, "")}%`);
    const result = await query
      .order("created_at", { ascending: false })
      .order("id")
      .range(data.page * 25, (data.page + 1) * 25 - 1);
    if (result.error) throw new Error("Unable to load rooms.");
    const counts = await context.supabase.rpc("live_viewer_counts", {
      _rooms: (result.data ?? []).map((r) => r.id),
    });
    if (counts.error) throw new Error("Unable to load viewers.");
    const viewers = z.record(z.string(), z.number()).parse(counts.data);
    return {
      rows: (result.data ?? []).map((r) => ({ ...r, viewerCount: viewers[r.id] ?? 0 })),
      count: result.count ?? 0,
    };
  });
export const listPkBattles = createServerFn({ method: "POST" })
  .middleware([adminAccess])
  .inputValidator(listSchema)
  .handler(async ({ context, data }) => {
    let query = context.supabase
      .from("pk_battles")
      .select(
        "id,status,starts_at,ends_at,finished_at,winner_id,result,created_at,pk_participants(id,user_id,room_id,score,profiles(display_name,level))",
        { count: "exact" },
      );
    if (data.q) query = query.ilike("status", `%${data.q.replace(/[\\%_]/g, "")}%`);
    const result = await query
      .order("created_at", { ascending: false })
      .order("id")
      .range(data.page * 25, (data.page + 1) * 25 - 1);
    if (result.error) throw new Error("Unable to load battles.");
    const expired = (result.data ?? []).filter(
      (b) => b.status === "active" && b.ends_at && Date.parse(b.ends_at) <= Date.now(),
    );
    if (expired.length) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await Promise.all(
        expired.map(async (b) => {
          const r = await supabaseAdmin.rpc("finish_pk_battle", { _battle_id: b.id });
          if (r.error) throw new Error("Unable to finalize battle.");
        }),
      );
      const refreshed = await context.supabase
        .from("pk_battles")
        .select(
          "id,status,starts_at,ends_at,finished_at,winner_id,result,created_at,pk_participants(id,user_id,room_id,score,profiles(display_name,level))",
        )
        .in(
          "id",
          (result.data ?? []).map((b) => b.id),
        );
      if (refreshed.error) throw new Error("Unable to load results.");
      const rows = (result.data ?? []).map((b) => refreshed.data.find((r) => r.id === b.id) ?? b);
      return { rows, count: result.count ?? 0 };
    }
    return { rows: result.data ?? [], count: result.count ?? 0 };
  });
export const battleRoomOptions = createServerFn({ method: "POST" })
  .middleware([adminAccess])
  .handler(async ({ context }) => {
    const r = await context.supabase
      .from("live_rooms")
      .select("id,title,host_id,profiles(display_name)")
      .eq("status", "live")
      .order("created_at", { ascending: false })
      .limit(100);
    if (r.error) throw new Error("Unable to load active rooms.");
    return r.data;
  });
export const createBattle = createServerFn({ method: "POST" })
  .middleware([adminAccess])
  .inputValidator(battleCreateSchema)
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const r = await supabaseAdmin.rpc("create_pk_battle", {
      _actor: context.userId,
      _room_a: data.roomA,
      _room_b: data.roomB,
      _duration: data.duration,
    });
    if (r.error)
      throw new Error(
        r.error.code === "22023"
          ? "Choose two available, verified hosts."
          : "Unable to create battle.",
      );
    return { id: r.data };
  });
export const stopBattle = createServerFn({ method: "POST" })
  .middleware([adminAccess])
  .inputValidator(stopBattleSchema)
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const r = await supabaseAdmin.rpc("finish_pk_battle", {
      _battle_id: data.battleId,
      _stop: true,
      _actor: context.userId,
    });
    if (r.error) throw new Error("Unable to stop battle.");
    return { ok: true };
  });
export const getLiveRoom = createServerFn({ method: "POST" })
  .middleware([adminAccess])
  .inputValidator(z.object({ roomId: z.uuid() }).strict())
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const r = await supabaseAdmin.rpc("live_snapshot", {
      _actor: context.userId,
      _room: data.roomId,
    });
    if (r.error) throw new Error("Unable to load room.");
    return liveSnapshotSchema.parse(r.data);
  });
export const moderateUser = createServerFn({ method: "POST" })
  .middleware([adminAccess])
  .inputValidator(moderationSchema)
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const r = await supabaseAdmin.rpc("moderate_live_user", {
      _actor: context.userId,
      _target: data.userId,
      _action: data.action,
      _reason: data.reason,
      _minutes: data.minutes,
    });
    if (r.error) throw new Error("Unable to apply moderation.");
    return { id: r.data };
  });
export const userModeration = createServerFn({ method: "POST" })
  .middleware([adminAccess])
  .inputValidator(z.object({ userId: z.uuid() }).strict())
  .handler(async ({ context, data }) => {
    const r = await context.supabase
      .from("moderation_actions")
      .select("id,action,reason,expires_at,created_at")
      .eq("target_user_id", data.userId)
      .order("created_at", { ascending: false })
      .limit(20);
    if (r.error) throw new Error("Unable to load moderation.");
    return r.data;
  });
