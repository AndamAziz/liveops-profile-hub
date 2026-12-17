import { createFileRoute } from '@tanstack/react-router';
import { giftSchema } from '@/lib/validation';
export const Route = createFileRoute('/api/public/v1/gifts/send')({ server: { handlers: { POST: async ({ request }) => {
  const { authenticateAndroid, apiResponse, boundedJson } = await import('@/lib/android-api.server');
  try {
    const auth = await authenticateAndroid(request);
    if (!auth) return apiResponse({ error: 'unauthorized' }, 401);
    let input: unknown; try { input = await boundedJson(request); } catch { return apiResponse({ error: 'invalid_json' }, 400); }
    const parsed = giftSchema.safeParse(input);
    if (!parsed.success) return apiResponse({ error: 'invalid_input' }, 400);
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data, error } = await supabaseAdmin.rpc('process_gift', { _sender_id: auth.userId, _recipient_id: parsed.data.recipientId, _room_id: parsed.data.roomId, _gift_id: parsed.data.giftId, _quantity: parsed.data.quantity, _idempotency_key: parsed.data.idempotencyKey, ...(parsed.data.battleId ? { _battle_id: parsed.data.battleId } : {}) });
    if (error) {
      // 22023/42501 are real refusals (no coins, LIVE over, banned...); anything else is reported to the owner.
      const { giftRefusal, reportGiftFailure } = await import('@/lib/gift-failures');
      const kind = giftRefusal(error.code);
      if (kind === 'failed') reportGiftFailure(supabaseAdmin, error, auth.userId);
      return apiResponse({ error: kind === 'failed' ? 'transaction_failed' : 'gift_rejected' }, kind === 'rejected' ? 409 : kind === 'forbidden' ? 403 : 503);
    }
    const { data: profile, error: profileError } = await auth.client.from('profiles').select('level,total_coins_sent').eq('id',auth.userId).single();
    if (profileError) return apiResponse({ transactionId: data, level: null });
    const { badgeForLevel } = await import('@/lib/phase2-schemas');
    return apiResponse({ transactionId: data, level: profile.level, totalCoinsSent: profile.total_coins_sent, badge: badgeForLevel(profile.level ?? 1) });
  } catch { return apiResponse({ error: 'service_unavailable' }, 503); }
} } } });
