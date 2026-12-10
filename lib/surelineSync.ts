import { createClient } from '@/lib/supabase/server';

/**
 * Read the latest sync heartbeat row for display. Surfaces on the Sureline
 * vendor detail page as "Rev G - Accepted · synced <when>" underneath the
 * EWP table title, and is the one place to look when debugging a stale
 * card ("select * from sureline_sync_heartbeat").
 */

export type SurelineSyncHeartbeat = {
  last_run_at: string;
  outcome: string;
  revision: string | null;
  generated_at: string | null;
  error_message: string | null;
};

type RawRow = {
  last_run_at: string;
  outcome: string;
  revision: string | null;
  generated_at: string | null;
  error_message: string | null;
};

export async function getSurelineSyncHeartbeat(): Promise<SurelineSyncHeartbeat | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('sureline_sync_heartbeat')
    .select('last_run_at, outcome, revision, generated_at, error_message')
    .eq('id', 'latest')
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const r = data as RawRow;
  return {
    last_run_at: r.last_run_at,
    outcome: r.outcome,
    revision: r.revision,
    generated_at: r.generated_at,
    error_message: r.error_message,
  };
}
