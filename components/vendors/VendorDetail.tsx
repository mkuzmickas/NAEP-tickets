'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, XCircle, Plus, Printer } from 'lucide-react';
import { PageContainer } from '@/components/ui/PageContainer';
import { PageHeader, StatTile, Card } from '@/components/ui/Primitives';
import { AddPoDialog } from '@/components/vendors/AddPoDialog';
import { PrintVendorReport } from '@/components/vendors/PrintVendorReport';
import { formatMoney, formatMoneyShort, formatMoneyShortSigned, formatPct } from '@/lib/money';
import type { PoWithTickets, TicketBrief, VendorSummary } from '@/lib/vendors';
import type { SurelineEwpBreakdown } from '@/lib/surelineEwp';
import type { SurelineSyncHeartbeat } from '@/lib/surelineSync';
import type { ScopePanel, VendorScopeBreakdown } from '@/lib/vendorScope';
import { EWP_LABEL } from '@/lib/ewp/ticket-ewp';
import { isCostReportVendor, isProgramSyncVendor } from '@/lib/vendorFlags';
import { SurelineEwpTable } from '@/components/vendors/SurelineEwpTable';

function formatReconciled(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function VendorDetail({
  vendor,
  scope,
  programSync,
}: {
  vendor: VendorSummary;
  /** Per-vendor 2026/2027 scope breakdown (phase 5). Omitted on the
   *  one call path that does not have it (e.g. legacy print render),
   *  in which case the annual panels fall back to vendor-level totals
   *  attributed to 2026 and "No 2027 scope identified" for 2027. */
  scope?: VendorScopeBreakdown;
  /** When present, swaps the ticket chip grid for a per-EWP budget table
   *  mirrored from the upstream portal (Sureline today). Also hides the
   *  "N tickets · N approved" chrome, same as cost-report vendors. */
  programSync?: {
    ewps: SurelineEwpBreakdown[];
    heartbeat: SurelineSyncHeartbeat | null;
  };
}) {
  const [addPoOpen, setAddPoOpen] = useState(false);
  // Cost-report vendors (Medallion today) have no field tickets — their
  // "N tickets · N approved" readouts are either 0 or legacy noise. Hide
  // the ticket chip in the subtitle and drop the Approved-by-Enbridge
  // tile for them so the dashboard only shows what the cost report drives.
  const costReport = isCostReportVendor(vendor.slug);
  // Program-sync vendors (Sureline today) get the same ticket-chrome
  // suppression plus an EWP breakdown table in place of the PO cards.
  const programSyncVendor = isProgramSyncVendor(vendor.slug);
  const hideTicketChrome = costReport || programSyncVendor;

  return (
    <>
    <div className="no-print h-full">
    <PageContainer wide>
      <div className="space-y-6">
        <div>
          <Link
            href="/vendors"
            className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--text)] mb-2 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2.25} />
            All vendors
          </Link>
          <PageHeader
            title={vendor.vendor_display_name}
            subtitle={
              <>
                {vendor.vendor_legal_name} ·{' '}
                <span className="tabular">{vendor.po_count} PO{vendor.po_count === 1 ? '' : 's'}</span>
                {!hideTicketChrome && (
                  <>
                    {' · '}
                    <span className="tabular">{vendor.ticket_count} ticket{vendor.ticket_count === 1 ? '' : 's'}</span>
                  </>
                )}
                {vendor.vendor_reconciled_at && (
                  <div
                    className="mt-0.5 text-xs text-[var(--text-muted)]"
                    title="Date this vendor's ticket list was last cross-checked against the vendor's authoritative log"
                  >
                    Reconciled with vendor as of{' '}
                    {formatReconciled(vendor.vendor_reconciled_at)}
                  </div>
                )}
              </>
            }
            action={
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--text-muted)]/40 transition-colors"
                  title="Print a light, greyscale-safe snapshot of this vendor's POs and tickets"
                >
                  <Printer className="h-4 w-4" strokeWidth={2.5} />
                  Print report
                </button>
                <button
                  type="button"
                  onClick={() => setAddPoOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[var(--brand-orange)] text-white px-4 py-2 text-sm font-semibold hover:opacity-90"
                >
                  <Plus className="h-4 w-4" strokeWidth={2.5} />
                  Add PO
                </button>
              </div>
            }
          />
        </div>

        {addPoOpen && <AddPoDialog onClose={() => setAddPoOpen(false)} />}

        <CommercialSummarySection
          vendor={vendor}
          scope={scope}
          hideTicketChrome={hideTicketChrome}
          programSyncVendor={programSyncVendor}
        />

        {programSync ? (
          <SurelineEwpTable
            vendor={vendor}
            rows={programSync.ewps}
            revision={programSync.heartbeat?.revision ?? null}
            syncedAt={programSync.heartbeat?.last_run_at ?? null}
          />
        ) : (
          <div className="space-y-4">
            {vendor.pos.map((po) => (
              <VendorPoCard key={po.id} po={po} />
            ))}
          </div>
        )}
      </div>
    </PageContainer>
    </div>
    <PrintVendorReport vendor={vendor} />
    </>
  );
}

/* --------------------------------------------------------------------------
   Phase 5 — Commercial summary section.

   Shared between every vendor detail page. Three bands:
     1. Life-of-project row:  PO Commitment · FAC · Forecast Commitment Gap
     2. Annual panels:        2026 Closeout + 2027 Execution side-by-side
     3. Attention line:       compact row of what still needs action

   Same visual vocabulary as the vendor-list card so a click from the
   overview lands on a page in the same language. Values are abbreviated
   on the panels but exact on the big headline tiles (where the user has
   come here specifically to read the number).
   -------------------------------------------------------------------------- */

function CommercialSummarySection({
  vendor,
  scope,
  hideTicketChrome,
  programSyncVendor,
}: {
  vendor: VendorSummary;
  scope?: VendorScopeBreakdown;
  hideTicketChrome: boolean;
  programSyncVendor: boolean;
}) {
  const committed = vendor.total_committed;
  const fac = vendor.total_forecast;
  const gap = fac - committed;
  const fullyForecasted =
    vendor.forecasted_po_count >= vendor.po_count && vendor.po_count > 0;
  const facCoverage =
    vendor.po_count > 0
      ? `${vendor.forecasted_po_count} of ${vendor.po_count} POs forecast`
      : '—';

  const atRisk = vendor.total_pending_value;
  const hasUnapproved = !hideTicketChrome && atRisk > 0.5;
  const forecastIncomplete = !fullyForecasted && vendor.po_count > 0;
  const overCommitted = vendor.total_lem > committed + 0.5;
  const anyAttention = hasUnapproved || forecastIncomplete || overCommitted || gap > 0.5;

  return (
    <div className="space-y-4">
      {/* ---- Life-of-project row ---- */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatTile
          label="PO Commitment"
          value={formatMoney(committed)}
          sub={`${vendor.po_count} PO${vendor.po_count === 1 ? '' : 's'} on file`}
        />
        <StatTile
          label="Forecast at Completion"
          value={formatMoney(fac)}
          sub={facCoverage}
        />
        <StatTile
          label="Forecast Commitment Gap"
          value={formatMoneyShortSigned(gap)}
          sub={gap > 0.5 ? 'FAC exceeds commitment' : gap < -0.5 ? 'FAC below commitment' : 'FAC = commitment'}
          tone={gap > 0.5 ? 'over' : gap < -0.5 ? 'under' : 'neutral'}
          emphasis
        />
      </div>

      {/* ---- Annual panels: 2026 Closeout + 2027 Execution ---- */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <AnnualDetailPanel
          year={2026}
          label="2026 Construction Closeout"
          panel={scope?.y2026 ?? emptyPanel()}
          source={scope?.source ?? 'po-scope-year-default'}
        />
        <AnnualDetailPanel
          year={2027}
          label="2027 Forward Execution"
          panel={scope?.y2027 ?? emptyPanel()}
          source={scope?.source ?? 'po-scope-year-default'}
          emphasis
        />
      </div>

      {/* ---- Commercial attention line ---- */}
      <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
        <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-semibold">
          Commercial attention
        </span>
        {!anyAttention && (
          <span className="text-[var(--under)] font-medium">
            ✓ No outstanding action
          </span>
        )}
        {gap > 0.5 && (
          <AttentionItem
            tone="over"
            label={`${formatMoneyShortSigned(gap)} forecast commitment gap`}
            hint="FAC exceeds authorised PO value. Review PO amendment or change order."
          />
        )}
        {overCommitted && (
          <AttentionItem
            tone="over"
            label="LEM has exceeded PO commitment"
            hint="Incurred-to-date is above the current authorised PO value."
          />
        )}
        {hasUnapproved && (
          <AttentionItem
            tone="over"
            label={`${formatMoneyShort(atRisk)} unapproved LEM`}
            hint={`${vendor.pending_count} ticket${vendor.pending_count === 1 ? '' : 's'} pending client sign-off.`}
          />
        )}
        {forecastIncomplete && (
          <AttentionItem
            tone="warn"
            label={`${vendor.po_count - vendor.forecasted_po_count}/${vendor.po_count} POs missing forecast`}
            hint="FAC falls back to committed for POs without % complete. Set % to improve coverage."
          />
        )}
        {!hideTicketChrome && (
          <span className="ml-auto text-[var(--text-muted)]">
            {vendor.approved_count} of {vendor.ticket_count} tickets approved by Enbridge
          </span>
        )}
      </div>
    </div>
  );
}

function AttentionItem({
  tone,
  label,
  hint,
}: {
  tone: 'over' | 'warn';
  label: string;
  hint?: string;
}) {
  const colour =
    tone === 'over' ? 'text-[var(--over)]' : 'text-[var(--warn)]';
  return (
    <span className={`inline-flex items-center gap-1 ${colour} font-medium`} title={hint}>
      <span aria-hidden="true">{tone === 'over' ? '●' : '●'}</span>
      {label}
    </span>
  );
}

function AnnualDetailPanel({
  year,
  label,
  panel,
  source,
  emphasis,
}: {
  year: 2026 | 2027;
  label: string;
  panel: ScopePanel;
  source: VendorScopeBreakdown['source'];
  emphasis?: boolean;
}) {
  const isForward = year === 2027;
  const bg = isForward ? 'var(--scope-2027-bg)' : 'var(--scope-2026-bg)';
  const border = isForward
    ? 'var(--scope-2027-border)'
    : 'var(--scope-2026-border)';
  const labelColor = isForward
    ? 'var(--scope-2027-text)'
    : 'var(--scope-2026-text)';
  const hasData = panel.revised != null || panel.incurred != null;

  return (
    <div
      className={`rounded-lg border p-4 ${
        emphasis && hasData ? 'ring-1 ring-[var(--scope-2027-border)]' : ''
      }`}
      style={{ background: bg, borderColor: border }}
    >
      <div
        className="text-[11px] uppercase tracking-widest font-semibold mb-3"
        style={{ color: labelColor }}
      >
        {label}
      </div>
      {hasData ? (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
          <DetailLine label="Revised budget" value={panel.revised} />
          <DetailLine label="Incurred" value={panel.incurred} />
          <DetailLine label="Forecast (FAC)" value={panel.forecast} bold />
          <DetailLine
            label="Remaining forecast"
            value={panel.remaining}
            tone={panel.remaining != null && panel.remaining < -0.5 ? 'over' : undefined}
          />
          <DetailLine
            label={isForward ? 'Additional required' : 'Variance (revised − FAC)'}
            value={
              isForward && panel.forecast != null && panel.revised != null
                ? Math.max(0, panel.forecast - (panel.revised ?? 0))
                : panel.variance
            }
            signed={!isForward}
            tone={
              panel.variance != null && panel.variance < -0.5
                ? 'over'
                : panel.variance != null && panel.variance > 0.5
                  ? 'under'
                  : undefined
            }
          />
        </dl>
      ) : (
        <p className="text-sm text-[var(--text-muted)] italic leading-snug py-2">
          {isForward
            ? source === 'sureline-ewps'
              ? 'No 2027 EWPs recorded for this vendor yet.'
              : 'No 2027 scope identified for this vendor yet. New or extended POs will appear here once issued.'
            : source === 'sureline-ewps'
              ? 'No 2026 EWPs recorded.'
              : '—'}
        </p>
      )}
    </div>
  );
}

function DetailLine({
  label,
  value,
  bold,
  signed,
  tone,
}: {
  label: string;
  value: number | null;
  bold?: boolean;
  signed?: boolean;
  tone?: 'over' | 'under';
}) {
  const toneClass =
    tone === 'over'
      ? 'text-[var(--over)]'
      : tone === 'under'
        ? 'text-[var(--under)]'
        : 'text-[var(--text)]';
  return (
    <div className="flex items-baseline justify-between gap-2">
      <dt className="text-[var(--text-muted)] text-xs">{label}</dt>
      <dd
        className={`tabular ${bold ? 'font-semibold text-sm' : 'text-sm'} ${toneClass}`}
        title={value != null ? formatMoney(value) : undefined}
      >
        {value == null
          ? '—'
          : signed
            ? formatMoneyShortSigned(value)
            : formatMoneyShort(value)}
      </dd>
    </div>
  );
}

function emptyPanel(): ScopePanel {
  return {
    revised: null,
    incurred: null,
    forecast: null,
    remaining: null,
    variance: null,
  };
}

function VendorPoCard({ po }: { po: PoWithTickets }) {
  const total = po.tickets.length;
  // Coloring rule matches Ticket Map: approved = client-side sign-off
  // (Aimsio "Approved by Client/PM"). Everything else — pending, Sent to
  // Client via Portal, See Notes, blank — reads red.
  const approved = po.tickets.filter((t) => t.approved).length;
  const pending = total - approved;
  const pctApp = total > 0 ? Math.round((approved / total) * 100) : 0;
  const pctUsed = po.committed > 0 ? (po.lem / po.committed) * 100 : 0;

  // Approval status is only set by (1) an Aimsio CSV import (reads
  // "Approved by Client/PM" from the vendor's own tracker) or (2)
  // uploading a signed PDF whose Aitken Creek stamp block the parser
  // verifies. No casual bulk-approve from this card.

  const pctTone =
    pctUsed > 100
      ? 'text-[var(--over)] bg-[var(--over-bg)]'
      : pctUsed > 80
        ? 'text-[var(--warn)] bg-[var(--warn-bg)]'
        : 'text-[var(--text-muted)] bg-[var(--surface-2)]';

  return (
    <Card>
      {/* Header */}
      <div className="px-6 py-5 border-b border-[var(--border)] flex items-start justify-between gap-4 flex-wrap">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href={`/tickets?po=${encodeURIComponent(po.po_number)}`}
              className="font-mono text-sm font-semibold tracking-wide uppercase text-[var(--text)] hover:text-[var(--brand-orange)] hover:underline underline-offset-2 decoration-2 transition-colors"
              title={`View every ticket logged against ${po.po_number}`}
            >
              {po.po_number}
            </Link>
            {po.vendor_job_ref && (
              <span
                className="font-mono text-[10px] font-semibold tracking-wide uppercase text-[var(--text-muted)] bg-[var(--surface-2)] border border-[var(--border)] px-1.5 py-0.5 rounded"
                title="Vendor's own job number"
              >
                {po.vendor_job_ref}
              </span>
            )}
            {po.ewp_tracked && (
              <span
                className="inline-flex items-center rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider bg-[var(--amber)] text-[var(--text)]"
                title="This PO is broken down by EWP on the Ticket Map"
              >
                Tracked by EWP
              </span>
            )}
          </div>
          {po.project_cost_code && (
            <div className="font-mono text-[10px] text-[var(--text-muted)] mt-0.5">
              {po.project_cost_code}
            </div>
          )}
          <p className="text-sm text-[var(--text)]/85 mt-2 max-w-xl">
            {po.scope ?? (
              <span className="italic text-[var(--text-muted)]">
                No description
              </span>
            )}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2 shrink-0">
          <div
            className={`text-xs font-semibold tabular px-2.5 py-1 rounded ${pctTone}`}
          >
            {formatPct(pctUsed)}
          </div>
          {total > 0 && (
            <div className="flex items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1 text-[var(--under)] font-medium tabular">
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2.5} />
                {approved}
              </span>
              <span className="inline-flex items-center gap-1 text-[var(--over)] font-medium tabular">
                <XCircle className="h-3.5 w-3.5" strokeWidth={2.5} />
                {pending}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Money strip */}
      <div className="px-6 py-4 grid grid-cols-2 md:grid-cols-4 gap-6 border-b border-[var(--border)]">
        <MoneyStat label="Committed" value={po.committed} />
        <MoneyStat label="LEM-to-Date" value={po.lem} />
        <ForecastStat
          fac={po.forecast}
          committed={po.committed}
          pct={po.percent_complete}
        />
        <MoneyStat
          label="Remaining"
          value={po.committed - po.lem}
          tone={po.committed - po.lem < 0 ? 'over' : undefined}
        />
      </div>

      {/* Approval progress — bar only, no bulk-approve action. */}
      {total > 0 && (
        <div className="px-6 pt-4">
          <div className="flex h-1.5 rounded-full overflow-hidden bg-[var(--over-bg)]">
            <div
              className="h-full bg-[var(--under)] transition-all"
              style={{ width: `${pctApp}%` }}
            />
          </div>
          <div className="mt-1.5 text-[11px] text-[var(--text-muted)] tabular">
            {pctApp}% approved · {approved} of {total} · {formatMoney(po.lem)} logged
          </div>
        </div>
      )}

      {/* Ticket chips — flat grid for most POs, EWP sub-buckets for
          those flagged as broken-down (2001285 today). Matches the
          Ticket Map's rendering pattern so the two views agree. */}
      <div className="px-6 py-5">
        {total === 0 ? (
          <p className="text-xs italic text-[var(--text-muted)]">
            No tickets on file yet.
          </p>
        ) : po.is_ewp_broken_down ? (
          <div className="space-y-3">
            {bucketVendorTicketsByEwp(po.tickets).map((bucket) => (
              <EwpBucket
                key={bucket.kind + '-' + (bucket.ewp_no ?? 'x')}
                bucket={bucket}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {po.tickets.map((t) => (
              <TicketChip key={t.id} ticket={t} />
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}

// EWP-bucket types + helpers, mirroring lib/ticketMap.shared.ts but scoped
// to TicketBrief so we don't have to widen the vendor lib to MapTicket.
type VendorEwpBucket = {
  kind: 'ewp' | 'multiple' | 'unassigned';
  ewp_no: number | null;
  title: string;
  tickets: TicketBrief[];
  count: number;
  sum_billable: number;
};

function bucketVendorTicketsByEwp(
  tickets: TicketBrief[]
): VendorEwpBucket[] {
  const byEwp = new Map<number, TicketBrief[]>();
  const multiple: TicketBrief[] = [];
  const unassigned: TicketBrief[] = [];

  for (const t of tickets) {
    if (t.is_multiple_ewp) {
      multiple.push(t);
    } else if (t.ewp_no == null) {
      unassigned.push(t);
    } else {
      const arr = byEwp.get(t.ewp_no) ?? [];
      arr.push(t);
      byEwp.set(t.ewp_no, arr);
    }
  }

  const buckets: VendorEwpBucket[] = Array.from(byEwp.entries())
    .sort(([a], [b]) => a - b)
    .map(([ewp, ts]) => ({
      kind: 'ewp' as const,
      ewp_no: ewp,
      title: EWP_LABEL[ewp] ?? `EWP ${ewp}`,
      tickets: ts,
      count: ts.length,
      sum_billable: ts.reduce((s, t) => s + t.face_value, 0),
    }));

  if (multiple.length > 0) {
    buckets.push({
      kind: 'multiple',
      ewp_no: null,
      title: 'Multiple EWPs',
      tickets: multiple,
      count: multiple.length,
      sum_billable: multiple.reduce((s, t) => s + t.face_value, 0),
    });
  }
  if (unassigned.length > 0) {
    buckets.push({
      kind: 'unassigned',
      ewp_no: null,
      title: 'Unassigned to EWP',
      tickets: unassigned,
      count: unassigned.length,
      sum_billable: unassigned.reduce((s, t) => s + t.face_value, 0),
    });
  }

  return buckets;
}

function EwpBucket({ bucket }: { bucket: VendorEwpBucket }) {
  const leftBorderCls =
    bucket.kind === 'unassigned'
      ? 'border-l-[var(--warn)]'
      : bucket.kind === 'multiple'
        ? 'border-l-[var(--brand-orange)]'
        : 'border-l-[var(--amber)]';
  const outerBorderCls =
    bucket.kind === 'unassigned'
      ? 'border-[var(--warn)]/30'
      : bucket.kind === 'multiple'
        ? 'border-[var(--brand-orange)]/30'
        : 'border-[var(--border)]';

  return (
    <div
      className={`rounded-md border ${outerBorderCls} bg-[var(--surface)] overflow-hidden`}
    >
      <div
        className={`flex items-center justify-between gap-3 px-4 py-2.5 border-l-4 ${leftBorderCls} border-b border-b-[var(--border)]`}
      >
        <div className="min-w-0">
          {bucket.kind === 'unassigned' ? (
            <span className="font-semibold text-sm text-[var(--warn)]">
              Unassigned to EWP
            </span>
          ) : bucket.kind === 'multiple' ? (
            <>
              <span className="font-semibold text-sm text-[var(--brand-orange)]">
                Multiple EWPs
              </span>
              <span className="ml-2 text-xs text-[var(--text-muted)]">
                Ticket spans more than one EWP
              </span>
            </>
          ) : (
            <>
              <span className="font-semibold text-sm text-[var(--text)]">
                EWP #{bucket.ewp_no}
              </span>
              <span className="ml-2 text-xs text-[var(--text-muted)]">
                {bucket.title}
              </span>
            </>
          )}
        </div>
        <div className="text-xs tabular text-[var(--text-muted)] shrink-0">
          {bucket.count} · {formatMoney(bucket.sum_billable)}
        </div>
      </div>
      {bucket.kind === 'unassigned' && (
        <div className="px-4 pt-2.5 text-[11px] text-[var(--warn)] font-medium">
          ⚠ No WTP number yet.
        </div>
      )}
      <div className="px-4 py-3 flex flex-wrap gap-1.5">
        {bucket.tickets.map((t) => (
          <TicketChip key={t.id} ticket={t} />
        ))}
      </div>
    </div>
  );
}

function ForecastStat({
  fac,
  committed,
  pct,
}: {
  fac: number | null;
  committed: number;
  pct: number | null;
}) {
  if (fac == null) {
    return (
      <div>
        <div className="text-[10px] uppercase tracking-widest text-[var(--text-muted)] font-semibold">
          Forecast
        </div>
        <div className="tabular text-lg font-semibold mt-1 tracking-tight text-[var(--text-muted)]/60">
          —
        </div>
        <div className="text-[10px] text-[var(--text-muted)] mt-0.5 italic">
          Enter % complete on Forecast page
        </div>
      </div>
    );
  }
  const delta = fac - committed;
  const tone =
    delta > 0.5
      ? 'text-[var(--over)]'
      : delta < -0.5
        ? 'text-[var(--under)]'
        : 'text-[var(--text)]';
  const deltaTone =
    delta > 0.5
      ? 'text-[var(--over)]'
      : delta < -0.5
        ? 'text-[var(--under)]'
        : 'text-[var(--text-muted)]';
  return (
    <div>
      <div className="text-[10px] uppercase tracking-widest text-[var(--text-muted)] font-semibold">
        Forecast
      </div>
      <div className={`tabular text-lg font-semibold mt-1 tracking-tight ${tone}`}>
        {formatMoney(fac)}
      </div>
      <div className={`text-[10px] mt-0.5 tabular ${deltaTone}`}>
        {pct != null && (
          <span className="text-[var(--text-muted)]">
            {pct}% ·{' '}
          </span>
        )}
        {delta >= 0 ? '+' : ''}
        {formatMoney(delta)}
      </div>
    </div>
  );
}

function MoneyStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: 'over' | 'under' | 'warn';
}) {
  const cls =
    tone === 'over'
      ? 'text-[var(--over)]'
      : tone === 'under'
        ? 'text-[var(--under)]'
        : tone === 'warn'
          ? 'text-[var(--warn)]'
          : 'text-[var(--text)]';
  return (
    <div>
      <div className="text-[10px] uppercase tracking-widest text-[var(--text-muted)] font-semibold">
        {label}
      </div>
      <div className={`tabular text-lg font-semibold mt-1 tracking-tight ${cls}`}>
        {formatMoney(value)}
      </div>
    </div>
  );
}

function TicketChip({ ticket }: { ticket: TicketBrief }) {
  const router = useRouter();
  // Colour by client-side approval, not internal invoicing state — a
  // ticket sitting at 'invoiced' with approval_status = 'Sent to Client
  // via Portal' still isn't approved by the client and shouldn't render
  // green. Matches Ticket Map exactly.
  const cls = ticket.approved
    ? 'border-[var(--under)] bg-[var(--under-bg)] text-[var(--under)] hover:brightness-95'
    : 'border-[var(--over)] bg-[var(--over-bg)] text-[var(--over)] hover:brightness-95';
  const approvalNote = ticket.approval_status ?? 'no approval record';
  const label = ticket.ticket_number_short || ticket.ticket_number;
  return (
    <button
      onClick={() =>
        router.push(
          `/tickets?search=${encodeURIComponent(ticket.ticket_number)}`
        )
      }
      title={`${ticket.ticket_number} · ${ticket.ticket_date} · ${formatMoney(ticket.face_value)} · ${approvalNote}`}
      className={`tabular rounded border px-1.5 py-1 text-[0.7rem] font-medium ${cls}`}
    >
      {label}
    </button>
  );
}
