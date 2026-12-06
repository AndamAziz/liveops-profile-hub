import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/public/v1/rooms/events")({
  server: {
    handlers: {
      GET: async ({ request }) => (await import("@/lib/battle-api.server")).roomEventsGet(request),
    },
  },
});
