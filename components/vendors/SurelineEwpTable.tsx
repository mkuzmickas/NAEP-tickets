'use client';

import { Card } from '@/components/ui/Primitives';
import { formatMoney } from '@/lib/money';
import type { SurelineEwpBreakdown } from '@/lib/surelineEwp';
import type { VendorSummary } from '@/lib/vendors';

/* ----------------------------------------------------------------------------
   Per-EWP budget breakdown for Sureline, mirrored from the SureLine portal's
   Budget page via /api/sync/sureline. Replaces the ticket chip grid, which
   stopped being informative once Sureline costs are pulled from the upstream
   portal rather than uploaded as individual tickets.

   Rows group by scope-year + approval state (same grouping SureLine uses):
     - 2026 approved        (the work the client has bought)
     - 2026 not yet approved (if any)
     - 2027 priced, not yet approved
     - General / uncoded     (null scope_year, e.g. EWP 0)

   Program totals come from the vendor's already-synced revised_budget,
   total_lem and total_forecast rather than re-summed here -- same source
   either way, this avoids drift if the sync ever disagrees with itself.
   ---------------------------------------------------------------------------- */

type Group = {
  key: string;
  label: string;
  rows: SurelineEwpBreakdown[];
};

function cents(n: number): string {
  return formatMoney(n / 100);
}

function signedCents(n: number): string {
  const s = formatMoney(Math.abs(n) / 100);
  if (n > 0) return `+${s}`;
  if (n < 0) return `-${s}`;
  return s;
}

function remainingTone(cents: number): string {
  if (cents < -0.5) return 'text-[var(--over)]';
  if (cents > 0.5) return 'text-[var(--under)]';
  return 'text-[var(--text-muted)]';
}

function varianceTone(cents: number): string {
  // Spec: variance = pricedScope - forecast. Positive is under budget.
  if (cents < -0.5) return 'text-[var(--over)]';
  if (cents > 0.5) return 'text-[var(--under)]';
  return 'text-[var(--text-muted)]';
}

function groupRows(rows: SurelineEwpBreakdown[]): Group[] {
  const approved2026: SurelineEwpBreakdown[] = [];
  const unapproved2026: SurelineEwpBreakdown[] = [];
  const scope2027: SurelineEwpBreakdown[] = [];
  const general: SurelineEwpBreakdown[] = [];
  for (const r of rows) {
    if (r.scope_year == null) general.push(r);
    else if (r.scope_year === 2026 && r.approved) approved2026.push(r);
    else if (r.scope_year === 2026) unapproved2026.push(r);
    else if (r.scope_year === 2027) scope2027.push(r);
    else general.push(r);
  }
  const out: Group[] = [];
  if (approved2026.length > 0)
    out.push({
      key: '2026-approved',
      label: '2026 scope — approved budget (the work the client has bought)',
      rows: approved2026,
    });
  if (unapproved2026.length > 0)
    out.push({
      key: '2026-unapproved',
      label: '2026 scope — priced, not yet approved',
      rows: unapproved2026,
    });
  if (scope2027.length > 0)
    out.push({
      key: '2027',
      label: '2027 scope — priced, not yet approved',
      rows: scope2027,
    });
  if (general.length > 0)
    out.push({
      key: 'general',
      label: 'General & uncoded',
      rows: general,
    });
  return out;
}

export function SurelineEwpTable({
  vendor,
  rows,
  revision,
  syncedAt,
}: {
  vendor: VendorSummary;
  rows: SurelineEwpBreakdown[];
  revision: string | null;
  /** ISO timestamp of the last successful sync. */
  syncedAt: string | null;
}) {
  if (rows.length === 0) {
    return (
      <Card>
        <div className="px-6 py-6 text-sm text-[var(--text-muted)]">
          No EWP breakdown yet. The sync from the SureLine portal has not
          populated this table — run it from Supabase or wait for the daily
          9am cron.
        </div>
      </Card>
    );
  }
  const groups = groupRows(rows);

  // Program totals: use the vendor's already-synced fields rather than
  // re-sum the rows here. Both are driven by the same sync run, and
  // this keeps the row-level and program-level numbers from drifting
  // if the sync ever writes one without the other.
  const programRevised = vendor.total_revised_budget ?? 0;
  const programIncurred = vendor.total_lem;
  const programRemaining = programRevised - programIncurred;
  const programPctComplete =
    programRevised > 0 ? (programIncurred / programRevised) * 100 : 0;
  const programForecast = vendor.total_forecast;
  // Variance: priced - forecast. We don't have priced on the vendor
  // object (it's a SureLine concept), so use revised - forecast which
  // is the "vs approved budget" variance -- the number that shows on
  // the vendor-list card already.
  const programVariance = programRevised - programForecast;

  return (
    <Card>
      <div className="px-6 py-5 border-b border-[var(--border)]">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold tracking-wide uppercase text-[var(--text)]">
            EWP budgets, progress & forecast
          </h3>
          {(revision || syncedAt) && (
            <div className="text-[11px] text-[var(--text-muted)] tabular">
              {revision && <span>{revision}</span>}
              {revision && syncedAt && <span>{' · '}</span>}
              {syncedAt && <span>synced {formatSynced(syncedAt)}</span>}
            </div>
          )}
        </div>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Mirrored from the SureLine portal. Revised = the accepted budget;
          any approved change orders or trends are already folded in.
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[var(--surface-2)] text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-semibold">
            <tr>
              <th className="text-left px-4 py-2 w-16">EWP</th>
              <th className="text-left px-4 py-2">Title</th>
              <th className="text-right px-4 py-2">Revised</th>
              <th className="text-right px-4 py-2">Actual</th>
              <th className="text-right px-4 py-2">Remaining</th>
              <th className="text-right px-4 py-2 w-20">% Comp</th>
              <th className="text-right px-4 py-2">FAC</th>
              <th className="text-right px-4 py-2">Var @ FAC</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {groups.map((g) => (
              <EwpGroup key={g.key} group={g} />
            ))}
          </tbody>
          <tfoot className="border-t-2 border-[var(--border)] bg-[var(--surface-2)] font-semibold">
            <tr>
              <td className="px-4 py-3 text-xs uppercase tracking-wider text-[var(--text-muted)]">
                Program
              </td>
              <td className="px-4 py-3 text-xs text-[var(--text-muted)]">
                Sureline total
              </td>
              <td className="text-right px-4 py-3 tabular">{formatMoney(programRevised)}</td>
              <td className="text-right px-4 py-3 tabular">{formatMoney(programIncurred)}</td>
              <td
                className={`text-right px-4 py-3 tabular ${remainingTone(programRemaining * 100)}`}
              >
                {programRemaining > 0 ? '+' : programRemaining < 0 ? '-' : ''}
                {formatMoney(Math.abs(programRemaining))}
              </td>
              <td className="text-right px-4 py-3 tabular">
                {programPctComplete.toFixed(1)}%
              </td>
              <td className="text-right px-4 py-3 tabular">{formatMoney(programForecast)}</td>
              <td
                className={`text-right px-4 py-3 tabular ${varianceTone(programVariance * 100)}`}
              >
                {programVariance > 0 ? '+' : programVariance < 0 ? '-' : ''}
                {formatMoney(Math.abs(programVariance))}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </Card>
  );
}

function EwpGroup({ group }: { group: Group }) {
  // Subtotals per annual section so project-controls users can read
  // "2026 Closeout total" without scanning 15 rows. Excludes rows SureLine
  // has flagged funded-by-other-job or merged -- those carry no budget or
  // cost in this breakdown and would just zero-sum into the subtotal.
  const subBudget = group.rows
    .filter((r) => !r.funded_by_job && r.merged_into_ewp_no == null)
    .reduce((s, r) => s + r.budget_cents, 0);
  const subIncurred = group.rows
    .filter((r) => !r.funded_by_job && r.merged_into_ewp_no == null)
    .reduce((s, r) => s + r.incurred_cents, 0);
  const subForecast = group.rows
    .filter((r) => !r.funded_by_job && r.merged_into_ewp_no == null)
    .reduce((s, r) => s + r.forecast_cents, 0);
  const subRemaining = subBudget - subIncurred;
  const subVariance = subBudget - subForecast;
  const subPct = subBudget > 0 ? (subIncurred / subBudget) * 100 : 0;

  // Section banding — 2026 and 2027 groups get their scope-year tint so
  // the annual story is legible at a glance. "general / uncoded" keeps
  // the neutral surface-2.
  const headerBg = group.key.startsWith('2026')
    ? 'bg-[var(--scope-2026-bg)]'
    : group.key.startsWith('2027')
      ? 'bg-[var(--scope-2027-bg)]'
      : 'bg-[var(--surface-2)]/60';
  const headerColor = group.key.startsWith('2026')
    ? 'text-[var(--scope-2026-text)]'
    : group.key.startsWith('2027')
      ? 'text-[var(--scope-2027-text)]'
      : 'text-[var(--text-muted)]';

  return (
    <>
      <tr className={headerBg}>
        <td
          colSpan={8}
          className={`px-4 py-2 text-[11px] font-semibold uppercase tracking-widest ${headerColor}`}
        >
          {group.label}
        </td>
      </tr>
      {group.rows.map((r) => {
        const remaining = r.budget_cents - r.incurred_cents;
        const variance = r.budget_cents - r.forecast_cents;
        const notes: string[] = [];
        if (r.funded_by_job) notes.push(`funded by ${r.funded_by_job}`);
        if (r.merged_into_ewp_no != null)
          notes.push(`merged into EWP ${r.merged_into_ewp_no}`);
        return (
          <tr key={r.ewp_no} className="hover:bg-[var(--surface-2)]/40">
            <td className="px-4 py-2 font-mono text-xs text-[var(--text-muted)]">
              #{r.label}
            </td>
            <td className="px-4 py-2">
              <div>{r.title}</div>
              {notes.length > 0 && (
                <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                  {notes.join(' · ')}
                </div>
              )}
            </td>
            <td className="text-right px-4 py-2 tabular">{cents(r.budget_cents)}</td>
            <td className="text-right px-4 py-2 tabular">{cents(r.incurred_cents)}</td>
            <td
              className={`text-right px-4 py-2 tabular ${remainingTone(remaining)}`}
            >
              {signedCents(remaining)}
            </td>
            <td className="text-right px-4 py-2 tabular text-[var(--text-muted)]">
              {r.percent_complete == null
                ? '—'
                : `${r.percent_complete.toFixed(0)}%`}
            </td>
            <td className="text-right px-4 py-2 tabular">{cents(r.forecast_cents)}</td>
            <td
              className={`text-right px-4 py-2 tabular ${varianceTone(variance)}`}
            >
              {signedCents(variance)}
            </td>
          </tr>
        );
      })}
      {/* Per-section subtotal -- excludes rows flagged funded-by-other-job
          or merged-into (SureLine already has them attributed elsewhere). */}
      <tr className="bg-[var(--surface-2)]/40 border-y border-[var(--border)]">
        <td className="px-4 py-2 text-[10px] uppercase tracking-wider font-semibold text-[var(--text-muted)]">
          Subtotal
        </td>
        <td className="px-4 py-2 text-xs text-[var(--text-muted)] italic">
          {group.rows.length} package{group.rows.length === 1 ? '' : 's'}
        </td>
        <td className="text-right px-4 py-2 tabular font-semibold">{cents(subBudget)}</td>
        <td className="text-right px-4 py-2 tabular font-semibold">{cents(subIncurred)}</td>
        <td className={`text-right px-4 py-2 tabular font-semibold ${remainingTone(subRemaining)}`}>
          {signedCents(subRemaining)}
        </td>
        <td className="text-right px-4 py-2 tabular text-[var(--text-muted)]">
          {subPct.toFixed(1)}%
        </td>
        <td className="text-right px-4 py-2 tabular font-semibold">{cents(subForecast)}</td>
        <td className={`text-right px-4 py-2 tabular font-semibold ${varianceTone(subVariance)}`}>
          {signedCents(subVariance)}
        </td>
      </tr>
    </>
  );
}

function formatSynced(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
