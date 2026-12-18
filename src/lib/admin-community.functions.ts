import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Json } from "@/integrations/supabase/types";
import { adminAccess } from "./admin-data.functions";
import { adminCommunitySchema } from "./community-schemas";
import { z } from "zod";
import { adminResellerSchema } from "./reseller";
import { adminVerifyRowSchema } from "./verify-request";
import { adminFounderSchema } from "./founders";
import { adminCashoutSchema, cashoutReason, cashoutSettingsSchema } from "./cashout";
import { mediaRefusalsSchema } from "./word-filter";

export const adminCommunity = createServerFn({ method: "POST" })
  .middleware([adminAccess])
  .inputValidator(adminCommunitySchema)
  .handler(async ({ context, data }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    if (data.op === "analytics") {
      const [r, revenue, daily] = await Promise.all([
        db.rpc("admin_community_metrics", { _actor: context.userId }),
        // The app's share of every gift (service-only, admin-checked; rate from gift_fee_rates).
        db.rpc("app_revenue_report" as never, { _actor: context.userId, _days: 30 } as never),
        // Morning numbers (service-only, admin-checked; Baghdad days, deploy/admin/daily-report.sql).
        db.rpc("admin_daily_report" as never, { _actor: context.userId, _days: 14 } as never),
      ]);
      if (r.error) throw new Error("Unable to load metrics");
      return {
        metrics: r.data,
        revenue: revenue.error ? null : (revenue.data as Json),
        daily: daily.error ? null : (daily.data as Json),
      };
    }
    if (data.op === "integrations")
      return {
        integrations: {
          livekit: Boolean(
            process.env["LIVEKIT_URL"] &&
            process.env["LIVEKIT_API_KEY"] &&
            process.env["LIVEKIT_API_SECRET"],
          ),
          cdn: Boolean(process.env["HLS_PLAYBACK_BASE_URL"]),
          // Android app notifications: FCM_* on the server or the files saved below.
          push: Boolean(await (await import("./push.server")).fcmSettings()),
          payments: false,
        },
      };
    if (data.op === "firebase") return (await import("./push.server")).fcmStatus();
    if (data.op === "firebase_save")
      return (await import("./push.server")).saveFcmFiles(
        context.userId,
        data.serviceAccount,
        data.googleServices,
      );
    if (data.op === "retry_deletion") {
      const request = await db
        .from("account_deletions")
        .select("user_id")
        .eq("user_id", data.id)
        .single();
      if (request.error) throw new Error("Deletion request required");
      const r = await db.auth.admin.deleteUser(data.id, true);
      if (r.error) throw new Error("Authentication cleanup unavailable");
      await db
        .from("account_deletions")
        .update({ auth_deleted_at: new Date().toISOString() })
        .eq("user_id", data.id);
      const { cleanupAvatarFiles } = await import("./community.server");
      await cleanupAvatarFiles(data.id);
      return { ok: true };
    }
    if (data.op === "end_room") {
      const { terminateMediaRoom } = await import("./media.server");
      const room = await db
        .from("live_rooms")
        .select("media_room,media_state")
        .eq("id", data.id)
        .single();
      if (room.error) throw new Error("Room unavailable");
      if (
        room.data.media_room &&
        room.data.media_state !== "none" &&
        room.data.media_state !== "ended"
      ) {
        await terminateMediaRoom(room.data.media_room, {
          url: process.env["LIVEKIT_URL"],
          key: process.env["LIVEKIT_API_KEY"],
          secret: process.env["LIVEKIT_API_SECRET"],
        });
      }
      const r = await db.rpc("end_community_room", { _actor: context.userId, _room: data.id });
      if (r.error) throw new Error("Unable to end room");
      return { ok: true };
    }
    if (
      data.op === "report_status" ||
      data.op === "package_save" ||
      data.op === "host_grant" ||
      data.op === "host_revoke" ||
      data.op === "verify_grant" ||
      data.op === "verify_revoke" ||
      data.op === "level_grant"
    ) {
      const r = await db.rpc("admin_community_action", {
        _actor: context.userId,
        _action: data.op,
        ...(data.op === "package_save"
          ? { ...(data.values.id ? { _entity: data.values.id } : {}), _data: data.values }
          : {
              _entity: data.id,
              ...(data.op === "report_status" ? { _data: { status: data.status } } : {}),
              ...(data.op === "level_grant" ? { _data: { level: data.level } } : {}),
            }),
      });
      if (r.error) throw new Error("Admin action rejected");
      return { id: r.data };
    }
    if (data.op === "gift_fee") {
      // New commission for gifts from now on (admin-checked, audited; older gifts keep their rate).
      const r = await (db as unknown as SupabaseClient).rpc("admin_set_gift_fee", {
        _actor: context.userId,
        _commission: data.rate,
      });
      if (r.error) throw new Error("Unable to save the rate");
      return r.data as { rate: number };
    }
    if (data.op === "resellers" || data.op === "reseller_set" || data.op === "reseller_place") {
      // Coin resellers: list, add/remove one by username, or set their city (admin-checked, audited).
      const sb = db as unknown as SupabaseClient;
      if (data.op === "reseller_place") {
        const r = await sb.rpc("admin_set_reseller_place", {
          _actor: context.userId,
          _user: data.userId,
          _place: data.place,
        });
        if (r.error) throw new Error("Unable to save the city");
      }
      if (data.op === "reseller_set") {
        const r = await sb.rpc("admin_set_reseller", {
          _actor: context.userId,
          _username: data.username,
          _active: data.active,
        });
        if (r.error)
          throw new Error(r.error.code === "P0002" ? "User not found" : "Unable to save reseller");
      }
      const r = await sb.rpc("admin_resellers", { _actor: context.userId });
      if (r.error) throw new Error("Unable to load resellers");
      return { resellers: z.array(adminResellerSchema).parse(r.data ?? []) };
    }
    if (data.op === "founders" || data.op === "founder_set") {
      // Founder badge (owner's choice, admin-checked, audited).
      const sb = db as unknown as SupabaseClient;
      const r =
        data.op === "founder_set"
          ? await sb.rpc("admin_set_founder", {
              _actor: context.userId,
              _username: data.username,
              _on: data.on,
            })
          : await sb.rpc("admin_founders", { _actor: context.userId });
      if (r.error)
        throw new Error(r.error.code === "P0002" ? "User not found" : "Unable to save founder");
      return { founders: z.array(adminFounderSchema).parse(r.data ?? []) };
    }
    if (data.op === "verify_requests" || data.op === "verify_decide") {
      // Blue tick requests (admin-checked; approving gives the tick through the audited action).
      const sb = db as unknown as SupabaseClient;
      if (data.op === "verify_decide") {
        const d = await sb.rpc("admin_decide_verification", {
          _actor: context.userId,
          _request: data.id,
          _approve: data.approve,
        });
        if (d.error) throw new Error("Unable to save the decision");
      }
      const r = await sb.rpc("admin_verify_requests", { _actor: context.userId });
      if (r.error) throw new Error("Unable to load requests");
      return { requests: z.array(adminVerifyRowSchema).parse(r.data ?? []) };
    }
    if (data.op === "cashouts" || data.op === "cashout_decide" || data.op === "cashout_settings") {
      // Cash-out requests: list, mark paid (ID checked the first time) or decline with a refund.
      const sb = db as unknown as SupabaseClient;
      if (data.op === "cashout_settings") {
        const r = await sb.rpc("admin_cashout_settings", {
          _actor: context.userId,
          _enabled: data.enabled ?? null,
          _iqd_per_million: data.iqd_per_million ?? null,
          _usd_per_million: data.usd_per_million ?? null,
          _min_coins: data.min_coins ?? null,
          _weekly_max_coins: data.weekly_max_coins ?? null,
          _hold_days: data.hold_days ?? null,
        });
        if (r.error) throw new Error("Unable to save the settings");
        return { settings: cashoutSettingsSchema.parse(r.data) };
      }
      if (data.op === "cashout_decide") {
        const d = await sb.rpc("admin_cashout_decide", {
          _actor: context.userId,
          _id: data.id,
          _paid: data.paid,
          _note: data.note,
          _id_checked: data.id_checked,
        });
        if (d.error)
          throw new Error(cashoutReason(d.error.message ?? "", "Unable to save the decision"));
      }
      const [r, s] = await Promise.all([
        sb.rpc("admin_cashout_requests", {
          _actor: context.userId,
          _status: data.op === "cashouts" ? data.status : "pending",
        }),
        sb.rpc("admin_cashout_settings", { _actor: context.userId }),
      ]);
      if (r.error || s.error) throw new Error("Unable to load requests");
      return {
        requests: z.array(adminCashoutSchema).parse(r.data ?? []),
        settings: cashoutSettingsSchema.parse(s.data),
      };
    }
    if (data.op === "sounds_admin" || data.op === "sound_add" || data.op === "sound_status") {
      // Admin -> Music (service-only admin-checked functions; the media work runs with ffmpeg).
      const m = await import("./sounds.server");
      const sb = db as unknown as SupabaseClient;
      if (data.op === "sound_add")
        return m.adminSoundAdd(sb, context.userId, {
          audioPath: data.audioPath,
          coverPath: data.coverPath,
          title: data.title,
          artist: data.artist,
          licence: data.licence,
        });
      if (data.op === "sound_status")
        return m.adminSoundStatus(sb, context.userId, {
          sound: data.sound,
          status: data.status,
          reason: data.reason,
          strip: data.strip,
        });
      return m.adminSounds(sb, context.userId, data.q, data.kind);
    }
    if (
      data.op === "words" ||
      data.op === "word_add" ||
      data.op === "word_remove" ||
      data.op === "word_test"
    ) {
      // Admin -> Words: the blocked-word list for every comment, and the last refused pictures
      // (service-only admin-checked functions, deploy/moderation/word-filter.sql).
      const sb = db as unknown as SupabaseClient;
      if (data.op === "word_add") {
        const { defaultMode } = await import("./word-filter");
        const r = await sb.rpc("admin_word_add", {
          _actor: context.userId,
          _word: data.word,
          _mode: data.mode ?? defaultMode(data.word),
        });
        if (r.error)
          throw new Error(r.error.code === "22023" ? "This word can't be added" : "Unable to save");
        return { ok: true };
      }
      if (data.op === "word_remove") {
        const r = await sb.rpc("admin_word_remove", { _actor: context.userId, _word: data.word });
        if (r.error) throw new Error("Unable to save");
        return { ok: true };
      }
      if (data.op === "word_test") {
        const r = await sb.rpc("admin_word_test", { _actor: context.userId, _text: data.text });
        if (r.error) throw new Error("Unable to check");
        return z.object({ hit: z.string().nullable(), norm: z.string() }).parse(r.data);
      }
      const { blockedWordSchema } = await import("./word-filter");
      const [w, m] = await Promise.all([
        sb.rpc("admin_blocked_words", { _actor: context.userId, _q: data.q }),
        sb.rpc("admin_media_refusals", { _actor: context.userId, _limit: 50 }),
      ]);
      if (w.error || m.error) throw new Error("Unable to load");
      return {
        words: z.array(blockedWordSchema).parse(w.data ?? []),
        media: mediaRefusalsSchema.parse(m.data),
      };
    }
    if (data.op === "coin_grant") {
      // Credits a member's wallet by username: ledger row + audit log, retry-safe by key.
      const r = await (db as unknown as SupabaseClient).rpc("admin_grant_coins", {
        _actor: context.userId,
        _username: data.username,
        _amount: data.amount,
        _key: data.key,
        _note: data.note,
      });
      if (r.error)
        throw new Error(r.error.code === "P0002" ? "User not found" : "Unable to add coins");
      return r.data as {
        username: string;
        name: string;
        amount: number;
        balance: number;
        repeated?: boolean;
      };
    }
    if (data.op === "host_status") {
      const r = await db.from("user_roles").select("role").eq("user_id", data.id);
      if (r.error) throw new Error("Roles unavailable");
      const roles = r.data.map((row) => row.role);
      // verified / level_grant are newer than the generated types.
      const badge = await (db as unknown as SupabaseClient)
        .from("profiles")
        .select("verified,level_grant")
        .eq("id", data.id)
        .single();
      if (badge.error) throw new Error("Profile unavailable");
      const b = badge.data as { verified: boolean; level_grant: number };
      return {
        host: roles.includes("host"),
        admin: roles.includes("admin"),
        verified: b.verified,
        levelGrant: b.level_grant,
      };
    }
    if (!("page" in data)) throw new Error("Invalid admin operation");
    const table =
      data.op === "reports"
        ? "reports"
        : data.op === "audit"
          ? "audit_logs"
          : data.op === "ledger"
            ? "wallet_ledger"
            : data.op === "packages"
              ? "coin_packages"
              : "account_deletions";
    const columns =
      data.op === "reports"
        ? "id,reporter_id,reported_user_id,room_id,reason,details,status,created_at"
        : data.op === "audit"
          ? "id,actor_id,action,entity_type,entity_id,metadata,created_at"
          : data.op === "ledger"
            ? "id,user_id,delta,balance_after,reason,created_at"
            : data.op === "packages"
              ? "id,name,coins,price_minor,currency,active,created_at"
              : "user_id,requested_at,auth_deleted_at,storage_deleted_at";
    let query = db.from(table).select(columns, { count: "exact" });
    if (data.q && data.op !== "deletions")
      query = query.ilike(
        data.op === "reports" || data.op === "ledger"
          ? "reason"
          : data.op === "audit"
            ? "action"
            : "name",
        `%${data.q.replace(/[\\%_]/g, "")}%`,
      );
    const r = await query
      .order(data.op === "deletions" ? "requested_at" : "created_at", { ascending: false })
      .range(data.page * 25, data.page * 25 + 24);
    if (r.error) throw new Error("Unable to load records");
    return { rows: r.data, count: r.count ?? 0 };
  });
