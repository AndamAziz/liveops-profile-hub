import { z } from "zod";

/** Someone blocked or muted in one LIVE (live/interactions op `room_blocked`). */
export const roomBlockedSchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
  username: z.string().nullable(),
  avatar: z.string().nullable(),
  blocked: z.boolean(),
  muted_until: z.string().nullable(),
});
export type RoomBlocked = z.infer<typeof roomBlockedSchema>;
export const roomBlockedListSchema = z.array(roomBlockedSchema);

/** Someone blocked from your own LIVE on air now (community op `blocked`, additive `live`). */
export const liveBlockSchema = z.object({
  room: z.string(),
  id: z.string(),
  name: z.string().nullable(),
  username: z.string().nullable(),
  avatar: z.string().nullable(),
});
export type LiveBlock = z.infer<typeof liveBlockSchema>;
export const liveBlocksSchema = z.array(liveBlockSchema);
