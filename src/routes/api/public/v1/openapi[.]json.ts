import { createFileRoute } from "@tanstack/react-router";
import { androidOpenApi } from "@/lib/openapi";
export const Route = createFileRoute("/api/public/v1/openapi.json")({
  server: {
    handlers: {
      GET: () =>
        Response.json(androidOpenApi(), {
          headers: { "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff" },
        }),
    },
  },
});
