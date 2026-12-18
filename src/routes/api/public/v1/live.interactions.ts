import { createFileRoute } from "@tanstack/react-router";
import type { SupabaseClient } from "@supabase/supabase-js";
import { interactionSchema } from "@/lib/live-interaction-schemas";
export const Route = createFileRoute("/api/public/v1/live/interactions")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { authenticateAndroid, boundedJson, apiResponse } =
          await import("@/lib/android-api.server");
        try {
          const auth = await authenticateAndroid(request);
          if (!auth) return apiResponse({ error: "unauthorized" }, 401);
          let input: unknown;
          try {
            input = await boundedJson(request);
          } catch {
            return apiResponse({ error: "invalid_json" }, 400);
          }
          const parsed = interactionSchema.safeParse(input);
          if (!parsed.success) return apiResponse({ error: "invalid_input" }, 400);
          const d = parsed.data;
          const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
          if (d.op === "preferences") {
            const r = await db
              .from("profiles")
              .update({ notify_live: d.live, notify_social: d.social })
              .eq("id", auth.userId)
              .is("closed_at", null);
            if (r.error) return apiResponse({ error: "preferences_failed" }, 503);
            return apiResponse({ ok: true });
          }
          if (d.op === "inbox") {
            const r = await db
              .from("live_invitations")
              .select("id,room_id,sender_id,receiver_id,status,expires_at,created_at")
              .or(`sender_id.eq.${auth.userId},receiver_id.eq.${auth.userId}`)
              .order("created_at", { ascending: false })
              .limit(25);
            const rooms = await db
              .from("live_rooms")
              .select("id,title,media_state,status,category")
              .eq("host_id", auth.userId)
              .eq("status", "live")
              .order("created_at", { ascending: false })
              .limit(1);
            const role = await auth.client.rpc("has_role", {
              _user_id: auth.userId,
              _role: "host",
            });
            if (r.error || rooms.error || role.error)
              return apiResponse({ error: "inbox_unavailable" }, 503);
            return apiResponse({
              invitations: r.data.map((i) => ({
                ...i,
                status:
                  i.status === "pending" && Date.parse(i.expires_at) <= Date.now()
                    ? "expired"
                    : i.status,
              })),
              rooms: rooms.data,
              isHost: role.data,
              userId: auth.userId,
            });
          }
          if (d.op === "team") {
            // team_match_action is newer than the generated types; it checks host/admin itself.
            const r = await (db as unknown as SupabaseClient).rpc("team_match_action", {
              _actor: auth.userId,
              _room: d.roomId,
              _action: d.action,
              _teams: d.teams.map((m) => ({ user_id: m.userId, team: m.team })),
              _seconds: d.seconds,
            });
            if (r.error)
              return apiResponse(
                { error: "team_rejected" },
                r.error.code === "42501" ? 403 : r.error.code === "22023" ? 409 : 503,
              );
            return apiResponse({ ok: true, team: r.data });
          }
          if (d.op === "moderators") {
            // host_moderator_list is newer than the generated types.
            const r = await (db as unknown as SupabaseClient).rpc("host_moderator_list", {
              _actor: auth.userId,
            });
            if (r.error) return apiResponse({ error: "moderators_unavailable" }, 503);
            return apiResponse({ admins: r.data });
          }
          if (d.op === "engage") {
            if (d.kind === "background" && d.background) {
              // A LIVE background picture is looked at first (src/lib/media-check.ts).
              const { MediaRefused, avatarPath, checkOrRemove } =
                await import("@/lib/media-check.server");
              const path = avatarPath(d.background);
              try {
                await checkOrRemove(
                  db as unknown as SupabaseClient,
                  auth.userId,
                  [{ url: d.background, kind: "image", place: "live_bg" }],
                  {
                    bucket: "profile-avatars",
                    paths: path?.startsWith(`${auth.userId}/`) ? [path] : [],
                  },
                );
              } catch (e) {
                if (e instanceof MediaRefused)
                  return apiResponse({ error: "engage_rejected", reason: "media_refused" }, 422);
                throw e;
              }
            }
            // room_engage is newer than the generated types.
            const r = await (db as unknown as SupabaseClient).rpc("room_engage", {
              _actor: auth.userId,
              _room: d.roomId,
              _kind: d.kind,
              _count: d.count,
              ...(d.layout ? { _layout: d.layout } : {}),
              ...(d.kind === "background" ? { _background: d.background ?? null } : {}),
              ...(d.kind === "feature" ? { _target: d.target ?? null } : {}),
            });
            if (r.error)
              return apiResponse(
                { error: "engage_rejected" },
                r.error.code === "42501" ? 403 : r.error.code === "22023" ? 409 : 503,
              );
            if (d.kind === "background") {
              // Keep only the picture now on air in the host's folder (best effort).
              try {
                const keep = d.background?.split(`/${auth.userId}/`)[1];
                const list = await db.storage
                  .from("profile-avatars")
                  .list(auth.userId, { search: "live-bg-", limit: 100 });
                const old = (list.data ?? [])
                  .map((f) => f.name)
                  .filter((n) => n.startsWith("live-bg-") && n !== keep)
                  .map((n) => `${auth.userId}/${n}`);
                if (old.length) await db.storage.from("profile-avatars").remove(old);
              } catch {
                /* the next change cleans up */
              }
            }
            return apiResponse(r.data);
          }
          if (d.op === "extras" || d.op === "seat") {
            // seat_action/room_extras are newer than the generated types.
            const rpc = db as unknown as SupabaseClient;
            if (d.op === "extras") {
              const r = await rpc.rpc("room_extras", { _actor: auth.userId, _room: d.roomId });
              if (r.error)
                return apiResponse(
                  { error: "room_unavailable" },
                  r.error.code === "42501" ? 403 : 503,
                );
              return apiResponse(r.data);
            }
            const r = await rpc.rpc("seat_action", {
              _actor: auth.userId,
              _action: d.action,
              _room: d.roomId,
              ...(d.targetId ? { _target: d.targetId } : {}),
              _media: d.media,
            });
            if (r.error)
              return apiResponse(
                {
                  error: "seat_rejected",
                  reason:
                    {
                      "Seats are full": "seats_full",
                      "Guest busy": "guest_busy",
                      "Eligible guest required": "guest_ineligible",
                      "Host is already on stage": "host_on_stage",
                    }[r.error.message] ?? "unavailable",
                },
                r.error.code === "42501" ? 403 : r.error.code === "22023" ? 409 : 503,
              );
            // Taking someone off the mic or closing / opening their mic is shown to the whole LIVE.
            {
              const { seatNotice } = await import("@/lib/mod-notice");
              const kind = seatNotice(d.action);
              if (kind && d.targetId && d.targetId !== auth.userId) {
                const { sendModNotice } = await import("@/lib/mod-notice.server");
                void sendModNotice(db, {
                  actor: auth.userId,
                  room: d.roomId,
                  kind,
                  target: d.targetId,
                });
              }
            }
            // The guest's existing media connection gains or loses the stage at once, so moving
            // on or off the mic never needs a reconnect (their next token carries the same).
            if (["kick", "mute", "unmute", "leave", "approve", "accept"].includes(d.action)) {
              const target =
                d.action === "leave" || d.action === "accept" ? auth.userId : d.targetId;
              const room = await db
                .from("live_rooms")
                .select("media_room")
                .eq("id", d.roomId)
                .single();
              if (target && room.data?.media_room) {
                const { updateMediaPermission } = await import("@/lib/media.server");
                await updateMediaPermission(
                  room.data.media_room,
                  target,
                  d.action === "unmute" || d.action === "approve" || d.action === "accept"
                    ? ["camera", "microphone"]
                    : d.action === "mute"
                      ? ["camera"]
                      : [],
                  {
                    url: process.env["LIVEKIT_URL"],
                    key: process.env["LIVEKIT_API_KEY"],
                    secret: process.env["LIVEKIT_API_SECRET"],
                  },
                ).catch(() => {});
              }
            }
            return apiResponse({ ok: true, seat: r.data });
          }
          if (d.op === "media_report") {
            const r = await (db as unknown as SupabaseClient).rpc("add_media_report", {
              _actor: auth.userId,
              _room: d.roomId,
              _report: d.report,
            });
            if (r.error) return apiResponse({ error: "report_rejected" }, 400);
            return apiResponse({ ok: true, saved: r.data === true });
          }
          if (d.op === "react") {
            // An emoji from the host or a mic guest: checked, paced and broadcast, never stored.
            const r = await (db as unknown as SupabaseClient).rpc("room_stage_react", {
              _actor: auth.userId,
              _room: d.roomId,
              _emoji: d.emoji,
              _nonce: d.nonce ?? "",
            });
            if (r.error)
              return apiResponse(
                { error: "react_rejected" },
                r.error.code === "42501" ? 403 : r.error.code === "22023" ? 409 : 503,
              );
            return apiResponse(r.data);
          }
          if (d.op === "dice") {
            // The stage dice game: the server throws two dice for a host or mic guest.
            const r = await (db as unknown as SupabaseClient).rpc("room_dice_roll", {
              _actor: auth.userId,
              _room: d.roomId,
            });
            if (r.error)
              return apiResponse(
                r.error.message === "Already rolled"
                  ? { error: "already_rolled", reason: "already_rolled" }
                  : { error: "dice_rejected" },
                r.error.code === "42501" ? 403 : r.error.code === "22023" ? 409 : 503,
              );
            return apiResponse(r.data);
          }
          if (d.op === "konkan") {
            // The stage Konkan game: the server deals, checks every move and keeps hands private.
            const { konkanCommand, KonkanReject } = await import("@/lib/konkan.server");
            const cmd =
              d.action === "lay"
                ? d.melds
                  ? { type: "lay" as const, melds: d.melds }
                  : null
                : d.action === "add"
                  ? d.meld && d.cards
                    ? { type: "add" as const, meld: d.meld, cards: d.cards }
                    : null
                  : d.action === "swap"
                    ? d.meld && d.card !== undefined
                      ? { type: "swap" as const, meld: d.meld, card: d.card }
                      : null
                    : d.action === "discard"
                      ? d.card !== undefined
                        ? { type: "discard" as const, card: d.card }
                        : null
                      : d.action === "draw" || d.action === "take" || d.action === "return"
                        ? { type: d.action }
                        : { action: d.action };
            if (!cmd) return apiResponse({ error: "invalid_input" }, 400);
            try {
              return apiResponse(
                await konkanCommand(db as unknown as SupabaseClient, auth.userId, d.roomId, cmd),
              );
            } catch (e) {
              if (e instanceof KonkanReject)
                return apiResponse({ error: "konkan_rejected", reason: e.code }, e.status);
              throw e;
            }
          }
          if (d.op === "viewer_ranking") {
            // Viewers ranked by the coins they sent in this LIVE (the RPC checks room access).
            const r = await (db as unknown as SupabaseClient).rpc("room_viewer_ranking", {
              _actor: auth.userId,
              _room: d.roomId,
            });
            if (r.error) return apiResponse({ error: "viewers_unavailable" }, 403);
            return apiResponse({ viewers: r.data ?? [] });
          }
          if (d.op === "recipient_gifters") {
            // Senders to one person on the stage, most coins first (the RPC checks room access).
            const r = await (db as unknown as SupabaseClient).rpc("room_recipient_gifters", {
              _actor: auth.userId,
              _room: d.roomId,
              _recipient: d.userId,
            });
            if (r.error) return apiResponse({ error: "gifters_unavailable" }, 403);
            return apiResponse({ gifters: r.data ?? [] });
          }
          if (d.op === "room_blocked") {
            // Who is blocked or muted in this LIVE, so they can be let back in one tap.
            const r = await (db as unknown as SupabaseClient).rpc("room_blocked_people", {
              _actor: auth.userId,
              _room: d.roomId,
            });
            if (r.error) return apiResponse({ error: "blocked_unavailable" }, 403);
            return apiResponse({ people: r.data ?? [] });
          }
          if (d.op === "battle_supporters") {
            // A PK side's contributors, most points first (the RPC checks access to that room).
            const r = await (db as unknown as SupabaseClient).rpc("battle_side_supporters", {
              _actor: auth.userId,
              _battle: d.battleId,
              _side: d.userId,
            });
            if (r.error) return apiResponse({ error: "supporters_unavailable" }, 403);
            return apiResponse({ supporters: r.data ?? [] });
          }
          if (d.op === "viewers") {
            const access = await auth.client.rpc("can_access_live_room", {
              _user_id: auth.userId,
              _room_id: d.roomId,
            });
            if (access.error || !access.data) return apiResponse({ error: "access_denied" }, 403);
            const r = await db
              .from("live_viewer_sessions")
              .select("user_id,profiles(display_name,username,avatar_url,level)")
              .eq("room_id", d.roomId)
              .is("left_at", null)
              .neq("user_id", auth.userId)
              .gt("last_seen_at", new Date(Date.now() - 60000).toISOString())
              .order("joined_at", { ascending: false })
              .limit(50);
            if (r.error) return apiResponse({ error: "viewers_unavailable" }, 503);
            return apiResponse({ viewers: r.data });
          }
          if (d.op === "end_room") {
            const r = await db
              .from("live_rooms")
              .select("host_id,media_room,media_state")
              .eq("id", d.roomId)
              .single();
            const role = await auth.client.rpc("has_role", {
              _user_id: auth.userId,
              _role: "admin",
            });
            if (r.error || role.error || (r.data.host_id !== auth.userId && !role.data))
              return apiResponse({ error: "owner_required" }, 403);
            if (r.data.media_room && !["none", "ended"].includes(r.data.media_state)) {
              const { terminateMediaRoom } = await import("@/lib/media.server");
              await terminateMediaRoom(r.data.media_room, {
                url: process.env["LIVEKIT_URL"],
                key: process.env["LIVEKIT_API_KEY"],
                secret: process.env["LIVEKIT_API_SECRET"],
              });
            }
            const result = await db.rpc("end_community_room", {
              _actor: auth.userId,
              _room: d.roomId,
            });
            if (result.error) return apiResponse({ error: "end_failed" }, 403);
            return apiResponse({ ok: true });
          }
          const r =
            d.op === "chat"
              ? await db.rpc("send_room_message", {
                  _actor: auth.userId,
                  _room: d.roomId,
                  _body: d.body,
                  _key: d.idempotencyKey,
                })
              : d.op === "control"
                ? await db.rpc("room_control", {
                    _actor: auth.userId,
                    _room: d.roomId,
                    _action: d.action,
                    ...(d.targetId ? { _target: d.targetId } : {}),
                    ...(d.messageId ? { _message: d.messageId } : {}),
                    _minutes: d.minutes,
                    _keywords: d.keywords,
                    _enabled: d.enabled,
                  })
                : await db.rpc("guest_action", {
                    _actor: auth.userId,
                    _action: d.action,
                    ...(d.roomId ? { _room: d.roomId } : {}),
                    ...(d.receiverId ? { _receiver: d.receiverId } : {}),
                    ...(d.invitationId ? { _invitation: d.invitationId } : {}),
                  });
          if (r.error)
            return apiResponse(
              {
                error: r.error.code === "P0001" ? "chat_rate_limit" : "action_rejected",
                // A comment with a word from the app's blocked list (additive, for the message).
                ...(d.op === "chat" && r.error.message === "Comment filtered"
                  ? { reason: "words" }
                  : {}),
              },
              r.error.code === "P0001" ? 429 : r.error.code === "42501" ? 403 : 409,
            );
          if (d.op === "control") {
            // Mutes, blocks, deleted comments, LIVE admins and comments on/off: everyone in the
            // LIVE sees who did it to whom (3 seconds at the top, a quiet line in the chat).
            const { controlNotice } = await import("@/lib/mod-notice");
            const kind = controlNotice(d.action, d.enabled);
            if (kind) {
              let target = d.targetId ?? null;
              if (kind === "comment_hidden" && d.messageId) {
                const m = await db
                  .from("chat_messages")
                  .select("user_id")
                  .eq("id", d.messageId)
                  .maybeSingle();
                target = m.data?.user_id ?? null;
              }
              const needsTarget = kind !== "comments_on" && kind !== "comments_off";
              if (!needsTarget || (target && target !== auth.userId)) {
                const { sendModNotice } = await import("@/lib/mod-notice.server");
                await sendModNotice(db, {
                  actor: auth.userId,
                  room: d.roomId,
                  kind,
                  target,
                  minutes: kind === "chat_mute" ? d.minutes : null,
                });
              }
            }
          }
          return apiResponse({ ok: true, id: r.data });
        } catch {
          return apiResponse({ error: "service_unavailable" }, 503);
        }
      },
    },
  },
});
