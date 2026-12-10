import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { Sidebar } from '@/components/Sidebar';
import { ProgramBar } from '@/components/ProgramBar';
import { getUserRole } from '@/lib/roles';
import { getSurelineSyncHeartbeat } from '@/lib/surelineSync';

export default async function AuthedLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const role = getUserRole(user);

  // Program bar surfaces the most recent successful upstream data pull.
  // Today that is the daily SureLine sync; as other syncs come online
  // this should become MAX(their heartbeats). Soft-failing so a dead
  // sync table never prevents the shell from rendering.
  const heartbeat = await getSurelineSyncHeartbeat().catch(() => null);
  const lastSyncedAt = heartbeat?.outcome === 'ok' ? heartbeat.last_run_at : null;

  return (
    <div className="authed-shell h-screen flex overflow-hidden bg-[var(--page-bg)]">
      <Sidebar role={role} />
      <div className="authed-body flex flex-1 min-w-0 flex-col overflow-hidden">
        <ProgramBar userEmail={user.email ?? ''} lastSyncedAt={lastSyncedAt} />
        <main className="flex-1 min-h-0 min-w-0 overflow-hidden">
          {children}
        </main>
      </div>
    </div>
  );
}
