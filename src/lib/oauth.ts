import { supabase } from "@/integrations/supabase/client";

/**
 * Starts a Supabase-hosted OAuth sign-in (the project's own Auth providers, configured in the
 * Supabase dashboard). The browser leaves the page; on return the Supabase client picks the
 * session up from the redirect URL, so callers only handle the error case.
 */
export async function signInWithProvider(provider: "google", redirectTo: string) {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo },
  });
  if (error) return { error, redirected: false as const };
  return { error: null, redirected: Boolean(data.url) };
}
