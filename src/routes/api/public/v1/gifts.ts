import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/public/v1/gifts")({
  server: {
    handlers: {
      GET: async ({ request }) => (await import("@/lib/battle-api.server")).giftsGet(request),
    },
  },
});
