import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** A shared video, profile or LIVE for its public page (no account needed). */
export const publicCard = createServerFn({ method: "GET" })
  .inputValidator(z.object({ kind: z.enum(["video", "profile", "room"]), id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const { loadPublicCard } = await import("./public-card.server");
    return { card: await loadPublicCard(data.kind, data.id) };
  });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The public pages' loader: a card, or null for a broken link or a failed read. */
export async function loadCard(kind: "video" | "profile" | "room", id: string) {
  if (!UUID.test(id)) return null;
  try {
    return (await publicCard({ data: { kind, id: id.toLowerCase() } })).card;
  } catch {
    return null;
  }
}
