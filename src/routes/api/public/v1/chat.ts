import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/public/v1/chat")({
  server: {
    handlers: {
      GET: async ({ request }) => (await import("@/lib/live-api.server")).chatGet(request),
      POST: async ({ request }) => (await import("@/lib/live-api.server")).roomAction(request),
    },
  },
});
