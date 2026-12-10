'use client';

import { useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Building2,
  Plus,
  Printer,
  Search,
} from 'lucide-react';
import { PageContainer } from '@/components/ui/PageContainer';
import { PageHeader } from '@/components/ui/Primitives';
import { formatMoney, formatMoneyShort, formatMoneyShortSigned } from '@/lib/money';
import { AddPoDialog } from '@/components/vendors/AddPoDialog';
import { PrintAllVendorsReport } from '@/components/vendors/PrintAllVendorsReport';
import { VendorCard } from '@/components/vendors/VendorCard';
import type { VendorSummary } from '@/lib/vendors';
import type { VendorScopeBreakdown } from '@/lib/vendorScope';
import { isCostReportVendor, isProgramSyncVendor } from '@/lib/vendorFlags';

/* --------------------------------------------------------------------------
   Phase 4 — Vendors overview.

   Page header: title + scope selector (All Scope / 2026 Closeout / 2027
   Execution) persisted via ?scope=url param.

   Commercial summary strip: PO commitment · FAC · Forecast commitment gap
   · Unapproved LEM exposure · Vendors requiring attention.

   Toolbar: search + sort (default: largest positive forecast gap).

   Grid: 2-col on desktop, 3 on xl, 1 on mobile. Cards are the four-section
   VendorCard component built in phase 4.
   -------------------------------------------------------------------------- */

type ScopeFilter = 'all' | '2026' | '2027';

type SortKey =
  | 'forecast_gap'
  | 'unapproved_exposure'
  | 'po_commitment'
  | 'incurred'
  | 'vendor_name'
  | 'last_reconciled';

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'forecast_gap', label: 'Forecast gap (largest first)' },
  { key: 'unapproved_exposure', label: 'Unapproved LEM exposure' },
  { key: 'po_commitment', label: 'Total PO commitment' },
  { key: 'incurred', label: 'Incurred cost' },
  { key: 'vendor_name', label: 'Vendor name (A–Z)' },
  { key: 'last_reconciled', label: 'Last reconciled' },
];

function parseScope(raw: string | null): ScopeFilter {
  if (raw === '2026' || raw === '2027') return raw;
  return 'all';
}

function vendorIsInScope(
  v: VendorSummary,
  scope: VendorScopeBreakdown | undefined,
  filter: ScopeFilter,
): boolean {
  if (filter === 'all') return true;
  const panel = filter === '2026' ? scope?.y2026 : scope?.y2027;
  if (!panel) return false;
  return panel.revised != null || panel.incurred != null || panel.forecast != null;
}

export function VendorGrid({
  vendors,
  scopes,
}: {
  vendors: VendorSummary[];
  /** Per-vendor annual scope breakdown, keyed by vendor slug. Computed
   *  server-side so the client never needs to fetch Sureline's EWP
   *  table itself. */
  scopes: Map<string, VendorScopeBreakdown>;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [search, setSearch] = useState('');
  const [addPoOpen, setAddPoOpen] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>('forecast_gap');

  const scopeFilter = parseScope(searchParams.get('scope'));

  function setScopeFilter(next: ScopeFilter) {
    const params = new URLSearchParams(searchParams.toString());
    if (next === 'all') params.delete('scope');
    else params.set('scope', next);
    router.push(`/vendors${params.toString() ? '?' + params.toString() : ''}`, {
      scroll: false,
    });
  }

  // Filter: scope + search
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vendors.filter((v) => {
      const scope = scopes.get(v.slug);
      if (!vendorIsInScope(v, scope, scopeFilter)) return false;
      if (!q) return true;
      return (
        v.vendor_display_name.toLowerCase().includes(q) ||
        v.vendor_legal_name.toLowerCase().includes(q) ||
        v.pos.some((p) => p.po_number.toLowerCase().includes(q))
      );
    });
  }, [vendors, scopes, scopeFilter, search]);

  // Sort
  const sorted = useMemo(() => {
    const arr = [...filtered];
    switch (sortKey) {
      case 'forecast_gap':
        arr.sort((a, b) =>
          (b.total_forecast - b.total_committed) -
          (a.total_forecast - a.total_committed),
        );
        break;
      case 'unapproved_exposure':
        arr.sort((a, b) => b.total_pending_value - a.total_pending_value);
        break;
      case 'po_commitment':
        arr.sort((a, b) => b.total_committed - a.total_committed);
        break;
      case 'incurred':
        arr.sort((a, b) => b.total_lem - a.total_lem);
        break;
      case 'vendor_name':
        arr.sort((a, b) =>
          a.vendor_display_name.localeCompare(b.vendor_display_name),
        );
        break;
      case 'last_reconciled':
        arr.sort((a, b) => {
          const ar = a.vendor_reconciled_at ?? '';
          const br = b.vendor_reconciled_at ?? '';
          return br.localeCompare(ar);
        });
        break;
    }
    return arr;
  }, [filtered, sortKey]);

  // Commercial summary strip metrics (respects scope filter)
  const strip = useMemo(() => {
    let committed = 0;
    let fac = 0;
    let atRisk = 0;
    let attention = 0;
    for (const v of filtered) {
      const scope = scopes.get(v.slug);
      // For scope-filtered views, use the panel figures where available.
      if (scopeFilter === '2026' && scope?.y2026) {
        committed += scope.y2026.revised ?? 0;
        fac += scope.y2026.forecast ?? 0;
      } else if (scopeFilter === '2027' && scope?.y2027) {
        committed += scope.y2027.revised ?? 0;
        fac += scope.y2027.forecast ?? 0;
      } else {
        committed += v.total_committed;
        fac += v.total_forecast;
      }
      const vatRisk = isTicketRelevant(v) ? v.total_pending_value : 0;
      atRisk += vatRisk;
      if (needsAttention(v)) attention += 1;
    }
    const gap = fac - committed;
    const forecastedPos = filtered.reduce((s, v) => s + v.forecasted_po_count, 0);
    const totalPos = filtered.reduce((s, v) => s + v.po_count, 0);
    return { committed, fac, gap, atRisk, attention, forecastedPos, totalPos };
  }, [filtered, scopes, scopeFilter]);

  return (
    <>
      <div className="no-print h-full">
        <PageContainer wide>
          <div className="space-y-5">
            <PageHeader
              title="Vendor Cost Control"
              subtitle="Commercial commitments, construction closeout and forward execution readiness."
              action={
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-sm font-semibold text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--text-muted)]/40 transition-colors"
                    title="Print/save a PDF summary of every vendor"
                  >
                    <Printer className="h-4 w-4" strokeWidth={2.5} />
                    Print PDF
                  </button>
                  <button
                    onClick={() => setAddPoOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[var(--brand-orange)] text-white px-3.5 py-2 text-sm font-semibold hover:opacity-90"
                  >
                    <Plus className="h-4 w-4" strokeWidth={2.5} />
                    Add PO
                  </button>
                </div>
              }
            />

            {/* ---- Scope selector ---- */}
            <ScopeTabs value={scopeFilter} onChange={setScopeFilter} />

            {/* ---- Commercial summary strip ---- */}
            <CommercialSummaryStrip
              scope={scopeFilter}
              committed={strip.committed}
              fac={strip.fac}
              gap={strip.gap}
              atRisk={strip.atRisk}
              attentionCount={strip.attention}
              forecastedPos={strip.forecastedPos}
              totalPos={strip.totalPos}
              vendorCount={filtered.length}
            />

            {/* ---- Search + sort toolbar ---- */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex-1 min-w-[260px] flex items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
                <Search className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={2.25} />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search vendor or PO number"
                  className="flex-1 bg-transparent text-sm placeholder:text-[var(--text-muted)] focus:outline-none"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                Sort by
                <select
                  value={sortKey}
                  onChange={(e) => setSortKey(e.target.value as SortKey)}
                  className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-sm text-[var(--text)] focus:outline-none focus:border-[var(--brand-navy)]"
                >
                  {SORT_OPTIONS.map((o) => (
                    <option key={o.key} value={o.key}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {addPoOpen && <AddPoDialog onClose={() => setAddPoOpen(false)} />}

            {/* ---- Vendor grid ---- */}
            {sorted.length === 0 ? (
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-12 text-center">
                <Building2 className="w-8 h-8 mx-auto text-[var(--text-muted)]/40 mb-3" />
                <p className="text-sm font-medium text-[var(--text)]">
                  {vendors.length === 0
                    ? 'No vendors on file yet.'
                    : scopeFilter !== 'all'
                      ? `No vendors with ${scopeFilter} scope match the current search.`
                      : 'No vendors match that search.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-2 2xl:grid-cols-3 gap-4">
                {sorted.map((v) => (
                  <VendorCard
                    key={v.slug}
                    vendor={v}
                    scope={scopes.get(v.slug) ?? {
                      source: 'po-scope-year-default',
                      y2026: {
                        revised: null, incurred: null, forecast: null,
                        remaining: null, variance: null,
                      },
                      y2027: {
                        revised: null, incurred: null, forecast: null,
                        remaining: null, variance: null,
                      },
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </PageContainer>
      </div>
      <PrintAllVendorsReport vendors={vendors} />
    </>
  );
}

/* ---------------------------------------------------------------- */

function ScopeTabs({
  value,
  onChange,
}: {
  value: ScopeFilter;
  onChange: (v: ScopeFilter) => void;
}) {
  const tabs: { key: ScopeFilter; label: string; tone: string }[] = [
    { key: 'all', label: 'All Scope', tone: 'default' },
    { key: '2026', label: '2026 Closeout', tone: 'scope-2026' },
    { key: '2027', label: '2027 Execution', tone: 'scope-2027' },
  ];
  return (
    <div className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] p-1">
      {tabs.map((t) => {
        const active = value === t.key;
        const activeColor =
          t.tone === 'scope-2026'
            ? 'bg-[var(--scope-2026-bg)] text-[var(--scope-2026-text)] border border-[var(--scope-2026-border)]'
            : t.tone === 'scope-2027'
              ? 'bg-[var(--scope-2027-bg)] text-[var(--scope-2027-text)] border border-[var(--scope-2027-border)]'
              : 'bg-[var(--brand-navy)]/[0.08] text-[var(--brand-navy)]';
        return (
          <button
            key={t.key}
            type="button"
            onClick={() => onChange(t.key)}
            className={`rounded px-3 py-1.5 text-xs font-semibold tracking-wide transition-colors ${
              active
                ? activeColor
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
            aria-pressed={active}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------------------- */

function CommercialSummaryStrip({
  scope,
  committed,
  fac,
  gap,
  atRisk,
  attentionCount,
  forecastedPos,
  totalPos,
  vendorCount,
}: {
  scope: ScopeFilter;
  committed: number;
  fac: number;
  gap: number;
  atRisk: number;
  attentionCount: number;
  forecastedPos: number;
  totalPos: number;
  vendorCount: number;
}) {
  const coverage = totalPos > 0 ? forecastedPos / totalPos : 0;
  const coverageLabel =
    totalPos === 0
      ? 'no POs'
      : coverage >= 0.999
        ? 'all POs forecast'
        : `${forecastedPos}/${totalPos} POs forecast`;
  return (
    <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
      <StripTile
        label={scope === '2027' ? '2027 Commitment' : scope === '2026' ? '2026 Commitment' : 'PO Commitment'}
        value={formatMoneyShort(committed)}
        valueExact={formatMoney(committed)}
        sub={`${vendorCount} vendor${vendorCount === 1 ? '' : 's'}`}
      />
      <StripTile
        label="Forecast at Completion"
        value={formatMoneyShort(fac)}
        valueExact={formatMoney(fac)}
        sub={coverageLabel}
        subTone={coverage < 1 ? 'warn' : undefined}
      />
      <StripTile
        label="Forecast Commitment Gap"
        value={formatMoneyShortSigned(gap)}
        valueExact={formatMoney(gap)}
        sub="FAC − committed"
        tone={gap > 0.5 ? 'over' : gap < -0.5 ? 'under' : 'neutral'}
        emphasis
      />
      <StripTile
        label="Unapproved LEM Exposure"
        value={formatMoneyShort(atRisk)}
        valueExact={formatMoney(atRisk)}
        sub="pending client sign-off"
        tone={atRisk > 0.5 ? 'over' : 'neutral'}
      />
      <StripTile
        label="Vendors Requiring Attention"
        value={String(attentionCount)}
        sub={`of ${vendorCount}`}
        tone={attentionCount > 0 ? 'warn' : 'neutral'}
      />
    </div>
  );
}

function StripTile({
  label,
  value,
  valueExact,
  sub,
  tone = 'neutral',
  subTone,
  emphasis,
}: {
  label: string;
  value: string;
  valueExact?: string;
  sub?: string;
  tone?: 'neutral' | 'over' | 'under' | 'warn';
  subTone?: 'warn';
  emphasis?: boolean;
}) {
  const toneClass =
    tone === 'over'
      ? 'text-[var(--over)]'
      : tone === 'under'
        ? 'text-[var(--under)]'
        : tone === 'warn'
          ? 'text-[var(--warn)]'
          : 'text-[var(--text)]';
  return (
    <div
      className={`rounded-lg border bg-[var(--surface)] border-[var(--border)] p-4 ${
        emphasis ? 'border-l-4 border-l-[var(--brand-orange)]' : ''
      }`}
    >
      <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-semibold">
        {label}
      </div>
      <div
        className={`mt-1.5 text-xl font-semibold tabular leading-tight ${toneClass}`}
        title={valueExact}
      >
        {value}
      </div>
      {sub && (
        <div
          className={`mt-1 text-[11px] leading-snug ${
            subTone === 'warn'
              ? 'text-[var(--warn)]'
              : 'text-[var(--text-muted)]'
          }`}
        >
          {sub}
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- */
// Helpers used by the summary strip

function isTicketRelevant(v: VendorSummary): boolean {
  return !isCostReportVendor(v.slug) && !isProgramSyncVendor(v.slug);
}

/** Flag a vendor as "requiring commercial attention" when any of:
 *   - forecast commitment gap > 0 (forecast exceeds commitment)
 *   - unapproved LEM exposure present
 *   - forecast coverage below 100%
 *   - over-committed (LEM > committed)
 */
function needsAttention(v: VendorSummary): boolean {
  const gap = v.total_forecast - v.total_committed;
  if (gap > 0.5) return true;
  if (isTicketRelevant(v) && v.total_pending_value > 0.5) return true;
  if (v.po_count > 0 && v.forecasted_po_count < v.po_count) return true;
  if (v.total_lem > v.total_committed + 0.5) return true;
  return false;
}
