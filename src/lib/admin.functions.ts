import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { assertAdmin } from './validation';
export const verifyAdmin = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data: verified, error: userError } = await context.supabase.auth.getUser();
  if (userError || !verified.user) throw new Error('Sign in required.');
  const { data, error } = await context.supabase.rpc('has_role', { _user_id: verified.user.id, _role: 'admin' });
  if (error) throw new Error('Unable to verify access.');
  assertAdmin(data);
  return { email: verified.user.email ?? '', userId: verified.user.id };
});
