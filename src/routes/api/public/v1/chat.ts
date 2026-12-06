import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { badgeForLevel } from '@/lib/phase2-schemas';

export const Route = createFileRoute('/api/public/v1/chat')({ server: { handlers: { GET: async ({ request }) => {
  const { authenticateAndroid, apiResponse } = await import('@/lib/android-api.server');
  try {
    const auth = await authenticateAndroid(request);
    if (!auth) return apiResponse({ error: 'unauthorized' }, 401);
    const params = new URL(request.url).searchParams;
    const input = z.object({ roomId: z.uuid(), before: z.iso.datetime().nullable() }).safeParse({ roomId: params.get('roomId'), before: params.get('before') });
    if (!input.success) return apiResponse({ error: 'invalid_input' }, 400);
    let query = auth.client.from('chat_messages').select('id,body,created_at,user_id,profiles(display_name,level)').eq('room_id', input.data.roomId);
    if (input.data.before) query = query.lt('created_at', input.data.before);
    const { data, error } = await query.order('created_at', { ascending: false }).order('id').limit(50);
    if (error) return apiResponse({ error: 'chat_unavailable' }, 503);
    return apiResponse({ messages: (data ?? []).map(message => ({ id: message.id, body: message.body, createdAt: message.created_at, author: { id: message.user_id, name: message.profiles?.display_name ?? '', level: message.profiles?.level ?? 1, badge: badgeForLevel(message.profiles?.level ?? 1) } })) });
  } catch { return apiResponse({ error: 'service_unavailable' }, 503); }
} } } });