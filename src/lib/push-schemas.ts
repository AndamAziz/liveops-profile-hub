import { z } from "zod";

export const pushSubscribeSchema = z.object({
  endpoint: z
    .string()
    .url()
    .max(1024)
    .refine((u) => u.startsWith("https://"), "invalid"),
  p256dh: z.string().regex(/^[A-Za-z0-9_-]{80,120}$/),
  auth: z.string().regex(/^[A-Za-z0-9_-]{16,40}$/),
  lang: z.enum(["en", "ckb", "ar"]).default("en"),
});
export type PushSubscribe = z.infer<typeof pushSubscribeSchema>;

export const pushUnsubscribeSchema = z.object({ endpoint: z.string().url().max(1024) });
