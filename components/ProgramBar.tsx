'use client';

import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export function ProgramBar({
  userEmail,
  lastSyncedAt,
}: {
  userEmail: string;
  /** ISO timestamp of the most recent successful upstream data refresh
   *  (SureLine daily pull today). Shown as "Synced <date>" in the bar
   *  so users see at a glance how fresh the dashboard numbers are.
   *  Omitted silently when no sync has happened yet. */
  lastSyncedAt?: string | null;
}) {
  const router = useRouter();

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  return (
    <header className="print:hidden shrink-0 flex items-center justify-between gap-4 bg-[var(--surface)] border-b border-[var(--border)] px-6 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-[var(--text)]">
            Aitken Creek Expansion Project
          </div>
          <div className="truncate text-xs text-[var(--text-muted)]">
            Enbridge Gas Inc. · d-44-L / 94-A-13 Aitken Creek · Project 30006386
          </div>
        </div>
        {/* Project phase pill — 2026 construction winds down while 2027
            execution ramps up. Subtle visual anchor for the annual
            scope conversation that runs through the redesigned pages. */}
        <span
          className="hidden sm:inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--scope-2027-border)] bg-[var(--scope-2027-bg)] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--scope-2027-text)]"
          title="Project is in the 2026 Construction Closeout and 2027 Forward Execution phase"
        >
          <span className="text-[var(--scope-2026-text)]">2026 Closeout</span>
          <span className="text-[var(--text-muted)] font-normal">·</span>
          <span>2027 Execution</span>
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-4">
        {lastSyncedAt && (
          <div className="hidden md:block text-right">
            <div className="text-[10px] uppercase tracking-widest text-[var(--text-muted)] font-medium">
              Last Sync
            </div>
            <div
              className="text-xs font-medium tabular text-[var(--text)]"
              title={`Last successful upstream refresh: ${lastSyncedAt}`}
            >
              {formatSyncedAt(lastSyncedAt)}
            </div>
          </div>
        )}
        <div className="text-right">
          <div className="text-[10px] uppercase tracking-widest text-[var(--text-muted)] font-medium">
            Project #
          </div>
          <div className="text-xs font-medium tabular text-[var(--text)]">
            30006386
          </div>
        </div>
        <div className="border-l border-[var(--border)] pl-4 text-right">
          <div className="max-w-[16rem] truncate text-xs font-medium text-[var(--text)]">
            {userEmail}
          </div>
          <button
            onClick={signOut}
            className="text-xs text-[var(--text-muted)] hover:text-[var(--over)] hover:underline"
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}

function formatSyncedAt(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
