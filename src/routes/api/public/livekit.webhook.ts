import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/public/livekit/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { apiResponse } = await import("@/lib/android-api.server");
        try {
          if (Number(request.headers.get("content-length") ?? 0) > 65536)
            return apiResponse({ error: "payload_too_large" }, 413);
          const reader = request.body?.getReader();
          if (!reader) return apiResponse({ error: "body_required" }, 400);
          const chunks: Uint8Array[] = [];
          let bytes = 0;
          try {
            while (true) {
              const part = await reader.read();
              if (part.done) break;
              bytes += part.value.byteLength;
              if (bytes > 65536) {
                await reader.cancel();
                return apiResponse({ error: "payload_too_large" }, 413);
              }
              chunks.push(part.value);
            }
          } finally {
            reader.releaseLock();
          }
          const buffer = new Uint8Array(bytes);
          let offset = 0;
          for (const part of chunks) {
            buffer.set(part, offset);
            offset += part.length;
          }
          const { verifiedMediaWebhook } = await import("@/lib/media.server");
          const event = await verifiedMediaWebhook(
            new TextDecoder().decode(buffer),
            request.headers.get("authorization"),
            {
              url: process.env["LIVEKIT_URL"],
              key: process.env["LIVEKIT_API_KEY"],
              secret: process.env["LIVEKIT_API_SECRET"],
            },
          );
          const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
          const r = await db.rpc("record_media_event", {
            _event_id: event.id,
            _room_name: event.room.name,
            _sid: event.room.sid,
            _event: event.event,
            _time: event.createdAt,
            ...(event.participant ? { _identity: event.participant.identity } : {}),
            _video: event.track?.type === 1 || event.track?.type === "VIDEO",
          });
          if (r.error) return apiResponse({ error: "event_rejected" }, 409);
          return apiResponse({ received: true });
        } catch {
          return apiResponse({ error: "invalid_signature_or_configuration" }, 401);
        }
      },
    },
  },
});
