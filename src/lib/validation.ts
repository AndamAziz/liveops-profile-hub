import { z } from 'zod';
export const loginSchema = z.object({ email: z.string().trim().email().max(254), password: z.string().min(1).max(128) });
export const giftSchema = z.object({ recipientId: z.uuid(), roomId: z.uuid(), giftId: z.uuid(), quantity: z.number().int().min(1).max(100), idempotencyKey: z.uuid(), battleId: z.uuid().optional() }).strict();
export const profileSchema = z.object({ display_name: z.string().trim().max(80), bio: z.string().trim().max(500), avatar_url: z.url().max(2048).refine(v => v.startsWith('https://')).nullable() }).strict();
export function assertAdmin(value: unknown): asserts value is true { if (value !== true) throw new Error('Administrator access required.'); }
export function pageHead(title: string, description: string) { return { meta: [{ title: `${title} · Kurd Tik` }, { name: 'description', content: description }, { property: 'og:title', content: `${title} · Kurd Tik` }, { property: 'og:description', content: description }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] }; }
