import { describe, expect, it } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { giftEditSchema, badgeForLevel } from '@/lib/phase2-schemas';
import { profileSchema } from '@/lib/validation';
import type { Database } from '@/integrations/supabase/types';

const edit = { name: 'Daf Drum', coin_cost: 10, rarity: 'common', art_key: 'daf', active: true };
describe('Phase 2 input protections', () => {
  it('rejects client changes to lifetime sent coins', () => { expect(profileSchema.safeParse({ display_name: 'Test', bio: '', avatar_url: null, total_coins_sent: 100 }).success).toBe(false); });
  it('rejects client changes to levels', () => { expect(profileSchema.safeParse({ display_name: 'Test', bio: '', avatar_url: null, level: 50 }).success).toBe(false); });
  it('allows hiding gifts without deleting them', () => { expect(giftEditSchema.parse({ ...edit, active: false }).active).toBe(false); });
  it('rejects fractional and zero coin prices', () => { expect(giftEditSchema.safeParse({ ...edit, coin_cost: 1.5 }).success).toBe(false); expect(giftEditSchema.safeParse({ ...edit, coin_cost: 0 }).success).toBe(false); });
  it('accepts only the four requested gift rarities', () => { for (const rarity of ['common','rare','epic','legendary']) expect(giftEditSchema.safeParse({ ...edit, rarity }).success).toBe(true); expect(giftEditSchema.safeParse({ ...edit, rarity: 'mythic' }).success).toBe(false); });
  for (const [from, to, badge] of [[1,10,'bronze'],[11,20,'silver'],[21,30,'gold'],[31,40,'diamond'],[41,50,'royal']] as const) {
    it(`uses ${badge} for levels ${from}–${to}`, () => { expect(badgeForLevel(from)).toBe(badge); expect(badgeForLevel(to)).toBe(badge); });
  }
});

const url = process.env['SUPABASE_URL'];
const key = process.env['SUPABASE_SERVICE_ROLE_KEY'];
const client = url && key ? createClient<Database>(url, key, { auth: { persistSession: false }, global: { fetch: (input, init) => { const headers = new Headers(init?.headers); headers.set('apikey', key); if (key.startsWith('sb_') && headers.get('Authorization') === `Bearer ${key}`) headers.delete('Authorization'); return fetch(input, { ...init, headers }); } } }) : null;
describe.skipIf(!client)('Phase 2 real database rules', () => {
  it('starts at level 1, reaches level 2 at 100 coins and level 3 at 400', async () => {
    if (!client) throw new Error('Test database access required');
    for (const [coins, level] of [[0,1],[99,1],[100,2],[399,2],[400,3]] as const) { const result = await client.rpc('level_for_coins', { coins }); expect(result.error).toBeNull(); expect(result.data).toBe(level); }
  });
  it('requires increasingly more coins for each level and caps at 50', async () => {
    if (!client) throw new Error('Test database access required');
    let prior = 0; let priorStep = 0;
    for (let level = 2; level <= 50; level++) {
      const coins = 100 * (level - 1) ** 2;
      expect(coins - prior).toBeGreaterThan(priorStep);
      const result = await client.rpc('level_for_coins', { coins }); expect(result.error).toBeNull(); expect(result.data).toBe(level);
      const below = await client.rpc('level_for_coins', { coins: coins - 1 }); expect(below.data).toBe(level - 1);
      priorStep = coins - prior; prior = coins;
    }
    const capped = await client.rpc('level_for_coins', { coins: 1000000000 }); expect(capped.data).toBe(50);
  }, 20000);
  for (const [name, coins, rarity] of [['Rose Petal',1,'common'],['Daf Drum',10,'common'],['Newroz Fire',50,'rare'],['Pomegranate',100,'rare'],['Mountain Eagle',500,'epic'],['Kurdish Dress',1000,'epic'],['Dabke Dance',2000,'epic'],['Golden Sun Flag',5000,'legendary'],['Kurdistan Castle',10000,'legendary']] as const) {
    it(`${name} costs ${coins} coins and is ${rarity}`, async () => {
      if (!client) throw new Error('Test database access required');
      const result = await client.from('gifts').select('coin_cost,rarity,active').eq('name', name).single(); expect(result.error).toBeNull(); expect(result.data).toEqual({ coin_cost: coins, rarity, active: true });
    });
  }
});
