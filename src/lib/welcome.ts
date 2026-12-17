import { z } from "zod";

/** welcome_info (deploy/account/welcome.sql): whether to show the one-time welcome steps. */
export const welcomeSchema = z.object({
  show: z.boolean().default(false),
  has_photo: z.boolean().default(false),
  people: z
    .array(
      z.object({
        id: z.string(),
        display_name: z.string().nullable().default(""),
        username: z.string().nullable(),
        avatar_url: z.string().nullable(),
        followers: z.coerce.number().default(0),
        live_room_id: z.string().nullable().default(null),
      }),
    )
    .default([]),
});
export type WelcomeInfo = z.infer<typeof welcomeSchema>;
export type WelcomeStep = "language" | "photo" | "people";

const KEY = "kt-welcome-done:";

/** The steps were finished or skipped on this device (the server remembers it too). */
export function welcomeSeen(userId: string) {
  try {
    return localStorage.getItem(KEY + userId) === "1";
  } catch {
    return false;
  }
}

export function markWelcomeSeen(userId: string) {
  try {
    localStorage.setItem(KEY + userId, "1");
  } catch {
    // Private browsing: the server still remembers it.
  }
}

/** Language always; a photo only for someone without one; people only when there are any. */
export function welcomeSteps(info: WelcomeInfo, canSavePhoto: boolean): WelcomeStep[] {
  return [
    "language",
    ...(!info.has_photo && canSavePhoto ? (["photo"] as const) : []),
    ...(info.people.length ? (["people"] as const) : []),
  ];
}
