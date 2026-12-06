import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/public/v1/pk-battles")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        (await import("@/lib/battle-api.server")).hostBattlePost(request),
      GET: async ({ request }) => (await import("@/lib/battle-api.server")).hostBattleGet(request),
    },
  },
});
