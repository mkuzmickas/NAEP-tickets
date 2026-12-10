import { createClient } from '@supabase/supabase-js';

/**
 * Service-role Supabase client. Bypasses RLS. Use ONLY in server routes
 * that gate on something other than a user session — crons, webhooks,
 * bearer-token endpoints.
 *
 * Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from env
 * each call (so a missing-env failure surfaces at the call site, not at
 * module load) and configures the client to not persist a session —
 * every call is a clean service-role request.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      'createAdminClient: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set',
    );
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
