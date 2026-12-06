import { describe, expect, it } from 'vitest';
import { assertAdmin, giftSchema, profileSchema } from '@/lib/validation';
const id = 'fa846792-4420-4356-b981-08e16d1946bd';
const gift = { recipientId:id, roomId:id, giftId:id, quantity:1, idempotencyKey:id };
describe('Phase 1 security rules', () => {
  it('only accepts verified admin access', () => { expect(() => assertAdmin(true)).not.toThrow(); for (const v of [false,'admin','true',null,undefined]) expect(() => assertAdmin(v)).toThrow(); });
  it('requires a gift idempotency key', () => { const { idempotencyKey:_, ...missing } = gift; expect(giftSchema.safeParse(missing).success).toBe(false); expect(giftSchema.safeParse(gift).success).toBe(true); });
  it('rejects client-supplied wallet amounts, PK scores, and sender identities', () => { for (const extra of [{balance:100},{score:100},{senderId:id},{totalCoins:1}]) expect(giftSchema.safeParse({...gift,...extra}).success).toBe(false); });
  it('rejects malformed and fractional gift inputs', () => { expect(giftSchema.safeParse({...gift,quantity:1.5}).success).toBe(false); expect(giftSchema.safeParse({...gift,recipientId:'invalid'}).success).toBe(false); });
  it('rejects role escalation through a profile update', () => { expect(profileSchema.safeParse({display_name:'Host',bio:'',avatar_url:null,role:'admin'}).success).toBe(false); });
});
