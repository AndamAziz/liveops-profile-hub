import { z } from "zod";

export const battleCreateSchema = z
  .object({
    roomA: z.uuid(),
    roomB: z.uuid(),
    duration: z.number().int().min(60).max(1800).default(300),
  })
  .strict()
  .refine((v) => v.roomA !== v.roomB, "Choose two different rooms.");
export const roomActionSchema = z
  .object({
    roomId: z.uuid(),
    action: z.enum(["join", "heartbeat", "leave", "chat"]),
    body: z.string().trim().min(1).max(500).optional(),
  })
  .strict()
  .refine((v) => v.action !== "chat" || Boolean(v.body), "Message required.");
export const moderationSchema = z
  .object({
    userId: z.uuid(),
    action: z.enum(["mute", "ban", "unban"]),
    reason: z.string().trim().min(1).max(1000),
    minutes: z.number().int().min(1).max(1440).default(10),
  })
  .strict();
export const roomCreateSchema = z.object({ title: z.string().trim().min(1).max(120) }).strict();
export const stopBattleSchema = z.object({ battleId: z.uuid() }).strict();
const participant = z.object({
  id: z.uuid(),
  user_id: z.uuid(),
  room_id: z.uuid(),
  score: z.number(),
  name: z.string(),
  level: z.number().nullable(),
});
export const liveSnapshotSchema = z.object({
  room: z.object({ id: z.uuid(), title: z.string(), status: z.string(), host_id: z.uuid() }),
  viewerCount: z.number(),
  battle: z
    .object({
      id: z.uuid(),
      status: z.string(),
      starts_at: z.string().nullable(),
      ends_at: z.string().nullable(),
      winner_id: z.string().nullable(),
      result: z.string().nullable(),
      participants: z.array(participant),
    })
    .nullable(),
  messages: z.array(
    z.object({
      id: z.uuid(),
      user_id: z.uuid(),
      name: z.string(),
      level: z.number().nullable(),
      body: z.string(),
      created_at: z.string(),
    }),
  ),
});
export type LiveSnapshot = z.infer<typeof liveSnapshotSchema>;
