import { z } from "zod";
import { giftSchema, profileSchema } from "./validation";
import { communityRequestSchema } from "./community-schemas";
import { interactionSchema } from "./live-interaction-schemas";
import { hostBattleActionSchema, roomActionSchema, roomCreateSchema } from "./phase3-schemas";
const request = (schema: z.ZodType) => ({
  required: true,
  content: {
    "application/json": { schema: z.toJSONSchema(schema, { io: "input", unrepresentable: "any" }) },
  },
});
const responses = {
  "200": { description: "Authoritative server result" },
  "400": { description: "Invalid input or JSON" },
  "401": { description: "Missing, expired or closed-account session" },
  "403": { description: "Access denied" },
  "409": { description: "Conflicting action, gift or idempotency key" },
  "429": { description: "Chat rate limit" },
  "503": { description: "Service unavailable or not configured" },
};
const post = (schema: z.ZodType, summary: string) => ({
  summary,
  security: [{ bearerAuth: [] }],
  requestBody: request(schema),
  responses,
});
const get = (summary: string, parameters: unknown[] = []) => ({
  summary,
  security: [{ bearerAuth: [] }],
  parameters,
  responses,
});
export function androidOpenApi() {
  return {
    openapi: "3.1.0",
    info: {
      title: "Kurd Tik Android API",
      version: "1.1.0",
      description:
        "Verified bearer sessions are required. No client-authored wallet, score, winner or viewer counts. Live media, billing and push remain externally configured.",
    },
    servers: [{ url: "/api/public/v1" }],
    components: { securitySchemes: { bearerAuth: { type: "http", scheme: "bearer" } } },
    paths: {
      "/me": {
        get: get("Own profile and server level"),
        patch: post(profileSchema, "Update only own display name, bio and avatar URL"),
      },
      "/wallet": { get: get("Own coin wallet") },
      "/gifts": { get: get("Enabled Kurdish gift catalogue") },
      "/gifts/send": {
        post: post(
          giftSchema,
          "Atomic idempotent gift; scores and levels computed only by the server",
        ),
      },
      "/community": {
        post: post(
          communityRequestSchema,
          "Safe profile/directory/social/report/notification/history/account operations",
        ),
      },
      "/rooms": {
        get: get("Room snapshot", [
          {
            name: "roomId",
            in: "query",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ]),
        post: post(roomCreateSchema, "Host creates a logical room, not a verified broadcast"),
      },
      "/rooms/action": { post: post(roomActionSchema, "Join, heartbeat, leave or legacy chat") },
      "/chat": {
        get: get("Visible unblocked chat history", [
          {
            name: "roomId",
            in: "query",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
          {
            name: "before",
            in: "query",
            required: false,
            schema: { type: "string", format: "date-time" },
          },
        ]),
        post: post(roomActionSchema, "Legacy chat; use live/interactions for idempotent sends"),
      },
      "/rooms/events": {
        get: get("Safe cursored gift presentation events", [
          {
            name: "roomId",
            in: "query",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
          { name: "after", in: "query", required: false, schema: { type: "integer", minimum: 0 } },
        ]),
      },
      "/pk-battles": {
        get: get("Host inbox or authoritative battle snapshot", [
          {
            name: "battleId",
            in: "query",
            required: false,
            schema: { type: "string", format: "uuid" },
          },
        ]),
        post: post(
          hostBattleActionSchema,
          "Host invite, accept, decline and random queue; never direct admin creation",
        ),
      },
      "/live/interactions": {
        post: post(
          interactionSchema,
          "Idempotent chat, likes, scoped moderation, guest consent, viewer list and safe room ending",
        ),
      },
      "/media/token": {
        post: post(
          z.object({ roomId: z.uuid() }).strict(),
          "Five-minute room-scoped token; only host or accepted guest may publish",
        ),
      },
    },
  };
}
