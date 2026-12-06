import { createFileRoute } from '@tanstack/react-router';
import { profileSchema } from '@/lib/validation';
export const Route = createFileRoute('/api/public/v1/me')({ server: { handlers: {
  GET: async ({ request }) => {
    const { authenticateAndroid, apiResponse } = await import('@/lib/android-api.server');
    try { const auth = await authenticateAndroid(request); if (!auth) return apiResponse({error:'unauthorized'},401); const {data,error} = await auth.client.from('profiles').select('id,display_name,avatar_url,bio,created_at,total_coins_sent,level').eq('id',auth.userId).single(); if(error) return apiResponse({error:'profile_unavailable'},503); const {badgeForLevel}=await import('@/lib/phase2-schemas'); return apiResponse({profile:{...data,badge:badgeForLevel(data.level??1)}}); } catch { return apiResponse({error:'service_unavailable'},503); }
  },
  PATCH: async ({ request }) => {
    const { authenticateAndroid, apiResponse, boundedJson } = await import('@/lib/android-api.server');
    try { const auth = await authenticateAndroid(request); if (!auth) return apiResponse({error:'unauthorized'},401); let input: unknown; try {input=await boundedJson(request);} catch {return apiResponse({error:'invalid_json'},400);} const parsed=profileSchema.safeParse(input); if(!parsed.success) return apiResponse({error:'invalid_input'},400); const {data,error}=await auth.client.from('profiles').update(parsed.data).eq('id',auth.userId).select('id,display_name,avatar_url,bio').single(); if(error) return apiResponse({error:'update_failed'},503); return apiResponse({profile:data}); } catch {return apiResponse({error:'service_unavailable'},503);}
  }
} } });
