import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/public/v1/pk-battles")({
  server: {
    handlers: {
      POST: async ({ request }) => (await import("@/lib/live-api.server")).battlePost(request),
    },
  },
});
