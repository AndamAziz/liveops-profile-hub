import type { PublishSource } from "@/lib/media.server";
import { createFileRoute } from "@tanstack/react-router";
import type { SupabaseClient } from "@supabase/supabase-js";
export const Route = createFileRoute("/api/public/v1/media/token")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { authenticateAndroid, boundedJson, apiResponse } =
          await import("@/lib/android-api.server");
        try {
          const auth = await authenticateAndroid(request);
          if (!auth) return apiResponse({ error: "unauthorized" }, 401);
          const { mediaTokenSchema } = await import("@/lib/live-interaction-schemas");
          const parsed = mediaTokenSchema.safeParse(await boundedJson(request));
          if (!parsed.success) return apiResponse({ error: "invalid_input" }, 400);
          const roomId = parsed.data.roomId;
          const { mediaOwners } = await import("@/lib/media-owner");
          // A page thrown out as a duplicate asks whether another page took its place.
          if (parsed.data.probe) {
            if (!parsed.data.tab) return apiResponse({ error: "invalid_input" }, 400);
            return apiResponse({ owner: mediaOwners.owner(auth.userId, roomId, parsed.data.tab) });
          }
          // Why this device's previous connect failed: kept in the server log for diagnosis.
          if (parsed.data.lastError)
            console.warn(
              `[media] reconnect user=${auth.userId} room=${roomId} after: ${parsed.data.lastError.replace(/\s+/g, " ")}`,
            );
          const config = {
            url: process.env["LIVEKIT_URL"],
            key: process.env["LIVEKIT_API_KEY"],
            secret: process.env["LIVEKIT_API_SECRET"],
          };
          const { signMediaToken, requireMediaConfig } = await import("@/lib/media.server");
          requireMediaConfig(config);
          const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
          // The checks are independent: run them together so joining a LIVE (or a PK side) is fast.
          const [access, room, guest, seat] = await Promise.all([
            auth.client.rpc("can_access_live_room", { _user_id: auth.userId, _room_id: roomId }),
            db
              .from("live_rooms")
              .select("host_id,status,media_room,media_state,test_only")
              .eq("id", roomId)
              .single(),
            db
              .from("live_invitations")
              .select("id")
              .eq("room_id", roomId)
              .eq("receiver_id", auth.userId)
              .eq("status", "accepted")
              .limit(1),
            // live_seats is newer than the generated types.
            (db as unknown as SupabaseClient)
              .from("live_seats")
              .select("host_muted")
              .eq("room_id", roomId)
              .eq("user_id", auth.userId)
              .eq("status", "active")
              .limit(1),
          ]);
          if (access.error || !access.data) return apiResponse({ error: "access_denied" }, 403);
          if (room.error || room.data.status !== "live" || room.data.test_only)
            return apiResponse({ error: "media_room_unavailable" }, 409);
          if (guest.error) return apiResponse({ error: "access_check_failed" }, 503);
          if (seat.error) return apiResponse({ error: "access_check_failed" }, 503);
          const onSeat = (seat.data ?? []).length > 0;
          const hostMuted = Boolean(seat.data?.[0]?.host_muted);
          const publish = room.data.host_id === auth.userId || guest.data.length > 0 || onSeat;
          // Only the host may share a screen (gaming LIVEs); guests use camera and microphone.
          const sources: PublishSource[] =
            room.data.host_id === auth.userId
              ? ["camera", "microphone", "screen_share", "screen_share_audio"]
              : onSeat && hostMuted
                ? ["camera"]
                : ["camera", "microphone"];
          const name = room.data.media_room ?? `kurd-tik-${roomId}`;
          if (!room.data.media_room) {
            const r = await db
              .from("live_rooms")
              .update({ media_room: name, media_state: "provisioning" })
              .eq("id", roomId);
            if (r.error) return apiResponse({ error: "provisioning_failed" }, 503);
          }
          const token = await signMediaToken(config, auth.userId, name, publish, sources);
          mediaOwners.note(auth.userId, roomId, parsed.data.tab ?? null);
          return apiResponse({
            token,
            url: config.url,
            room: name,
            expiresInSeconds: 300,
            canPublish: publish,
          });
        } catch {
          return apiResponse({ error: "media_not_configured_or_unavailable" }, 503);
        }
      },
    },
  },
});
