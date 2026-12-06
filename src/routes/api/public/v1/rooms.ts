import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/public/v1/rooms")({
  server: {
    handlers: {
      GET: async ({ request }) => (await import("@/lib/live-api.server")).roomGet(request),
      POST: async ({ request }) => (await import("@/lib/live-api.server")).roomPost(request),
    },
  },
});
