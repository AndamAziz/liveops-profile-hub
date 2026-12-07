import type { PublishSource } from "@/lib/media.server";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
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
          const parsed = z
            .object({ roomId: z.uuid() })
            .strict()
            .safeParse(await boundedJson(request));
          if (!parsed.success) return apiResponse({ error: "invalid_input" }, 400);
          const access = await auth.client.rpc("can_access_live_room", {
            _user_id: auth.userId,
            _room_id: parsed.data.roomId,
          });
          if (access.error || !access.data) return apiResponse({ error: "access_denied" }, 403);
          const config = {
            url: process.env["LIVEKIT_URL"],
            key: process.env["LIVEKIT_API_KEY"],
            secret: process.env["LIVEKIT_API_SECRET"],
          };
          const { signMediaToken, requireMediaConfig } = await import("@/lib/media.server");
          requireMediaConfig(config);
          const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
          const room = await db
            .from("live_rooms")
            .select("host_id,status,media_room,media_state,test_only")
            .eq("id", parsed.data.roomId)
            .single();
          if (room.error || room.data.status !== "live" || room.data.test_only)
            return apiResponse({ error: "media_room_unavailable" }, 409);
          const guest = await db
            .from("live_invitations")
            .select("id")
            .eq("room_id", parsed.data.roomId)
            .eq("receiver_id", auth.userId)
            .eq("status", "accepted")
            .limit(1);
          if (guest.error) return apiResponse({ error: "access_check_failed" }, 503);
          // live_seats is newer than the generated types.
          const seat = await (db as unknown as SupabaseClient)
            .from("live_seats")
            .select("host_muted")
            .eq("room_id", parsed.data.roomId)
            .eq("user_id", auth.userId)
            .eq("status", "active")
            .limit(1);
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
          const name = room.data.media_room ?? `kurd-tik-${parsed.data.roomId}`;
          if (!room.data.media_room) {
            const r = await db
              .from("live_rooms")
              .update({ media_room: name, media_state: "provisioning" })
              .eq("id", parsed.data.roomId);
            if (r.error) return apiResponse({ error: "provisioning_failed" }, 503);
          }
          return apiResponse({
            token: await signMediaToken(config, auth.userId, name, publish, sources),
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
