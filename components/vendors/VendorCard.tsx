'use client';

import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { formatMoney, formatMoneyShort, formatMoneyShortSigned } from '@/lib/money';
import type { VendorSummary } from '@/lib/vendors';
import type { ScopePanel, VendorScopeBreakdown } from '@/lib/vendorScope';
import { isCostReportVendor, isProgramSyncVendor } from '@/lib/vendorFlags';

/* ----------------------------------------------------------------------------
   Phase 4 vendor card — four-section commercial management layout.

   Section A — Identity: initials + name + legal + PO count + reconciliation
   Section B — Life-of-project: PO Commitment · FAC · Forecast Commitment Gap
   Section C — Annual scope: 2026 Closeout + 2027 Execution panels side-by-side
   Section D — Commercial attention: unapproved value / stale forecast / etc

   Cards target 2-column layouts on desktop. Internal numbers abbreviated
   ($16.39M / $873.8K) with full value in tooltips. Attention cues are
   restrained -- red tint and bold label only where a figure actually
   demands follow-up action.
   ---------------------------------------------------------------------------- */

const ACCENT_PALETTE = [
  { fg: '#1F4E79', bg: '#e6eef6' },
  { fg: '#0f766e', bg: '#e6f2f0' },
  { fg: '#7c3aed', bg: '#efe9fe' },
  { fg: '#a16207', bg: '#fbf1d9' },
  { fg: '#be123c', bg: '#fce7ed' },
  { fg: '#0369a1', bg: '#e0f0fa' },
  { fg: '#65a30d', bg: '#eef7dd' },
  { fg: '#c2410c', bg: '#fbe8dc' },
];

function accentFor(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return ACCENT_PALETTE[h % ACCENT_PALETTE.length];
}

function initials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

function formatDateShort(iso: string | null): string {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function VendorCard({
  vendor,
  scope,
}: {
  vendor: VendorSummary;
  scope: VendorScopeBreakdown;
}) {
  const accent = accentFor(vendor.vendor_display_name);
  const hideTicketChrome =
    isCostReportVendor(vendor.slug) || isProgramSyncVendor(vendor.slug);

  // Life-of-project commercial position (Section B)
  const committed = vendor.total_committed;
  const fac = vendor.total_forecast;
  const gap = fac - committed;
  const forecastedPct =
    vendor.po_count > 0 ? vendor.forecasted_po_count / vendor.po_count : 0;
  const fullyForecasted =
    vendor.forecasted_po_count >= vendor.po_count && vendor.po_count > 0;

  // Section D — attention footer
  const atRisk = vendor.total_pending_value;
  const hasUnapproved = !hideTicketChrome && atRisk > 0.5;
  const forecastIncomplete = !fullyForecasted && vendor.po_count > 0;

  return (
    <Link
      href={`/vendors?v=${encodeURIComponent(vendor.slug)}`}
      className="group flex flex-col rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 hover:border-[var(--text)]/25 hover:shadow-[0_4px_20px_-8px_rgba(0,0,0,0.12)] transition-all"
    >
      {/* ---- Section A — Identity ---- */}
      <div className="flex items-start gap-3 mb-5">
        <div
          className="shrink-0 w-11 h-11 rounded-md flex items-center justify-center text-sm font-semibold tabular"
          style={{ background: accent.bg, color: accent.fg }}
        >
          {initials(vendor.vendor_display_name)}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-semibold text-[var(--text)] tracking-tight leading-tight truncate">
            {vendor.vendor_display_name}
          </h3>
          <p className="text-[11px] text-[var(--text-muted)]/80 truncate mt-0.5">
            {vendor.vendor_legal_name}
          </p>
          <p className="text-[11px] text-[var(--text-muted)] truncate mt-1.5">
            Updated {formatDateShort(vendor.last_ticket_date)}
            {vendor.vendor_reconciled_at && (
              <>
                {' · '}reconciled {formatDateShort(vendor.vendor_reconciled_at)}
              </>
            )}
          </p>
        </div>
        <span className="shrink-0 tabular text-[11px] font-medium text-[var(--text-muted)] bg-[var(--surface-2)] px-2 py-0.5 rounded">
          {vendor.po_count} PO{vendor.po_count === 1 ? '' : 's'}
        </span>
      </div>

      {/* ---- Section B — Life-of-project commercial position ---- */}
      <div className="grid grid-cols-3 gap-4 mb-5">
        <SecondaryMetric
          label="PO Commitment"
          value={formatMoneyShort(committed)}
          title={formatMoney(committed)}
        />
        <SecondaryMetric
          label="FAC"
          value={formatMoneyShort(fac)}
          title={formatMoney(fac)}
          sub={
            fullyForecasted
              ? undefined
              : `${vendor.forecasted_po_count}/${vendor.po_count} forecast`
          }
          subTone={fullyForecasted ? undefined : 'warn'}
        />
        <PrimaryGap gap={gap} />
      </div>

      {/* Commitment coverage bar — committed ÷ FAC */}
      {fac > 0 && (
        <div className="mb-5">
          <div className="h-1.5 rounded-full bg-[var(--surface-2)] overflow-hidden">
            <div
              className={`h-full rounded-full ${
                gap > 0.5
                  ? 'bg-[var(--over)]'
                  : 'bg-[var(--under)]'
              }`}
              style={{
                width: `${Math.min(100, Math.max(2, (committed / fac) * 100))}%`,
              }}
              title={`${((committed / fac) * 100).toFixed(1)}% of FAC covered by current commitment`}
            />
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-[var(--text-muted)]">
            <span>{((committed / fac) * 100).toFixed(1)}% committed vs FAC</span>
            {forecastedPct < 1 && (
              <span
                className="text-[var(--warn)]"
                title={`Only ${vendor.forecasted_po_count} of ${vendor.po_count} POs have a % complete set; FAC for the rest falls back to committed`}
              >
                partial forecast coverage
              </span>
            )}
          </div>
        </div>
      )}

      {/* ---- Section C — Annual scope breakdown ---- */}
      <div className="grid grid-cols-2 gap-3 mb-5">
        <ScopePanelView
          year={2026}
          label="2026 Closeout"
          panel={scope.y2026}
          source={scope.source}
        />
        <ScopePanelView
          year={2027}
          label="2027 Execution"
          panel={scope.y2027}
          source={scope.source}
          emphasis
        />
      </div>

      {/* ---- Section D — Commercial attention footer ---- */}
      <div className="mt-auto flex items-center justify-between gap-3 text-[11px] text-[var(--text-muted)] border-t border-[var(--border)] pt-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
          {hasUnapproved && (
            <span className="inline-flex items-center gap-1 text-[var(--over)] font-medium">
              <span className="tabular">{formatMoneyShortSigned(atRisk).replace('+', '')}</span>
              <span>unapproved</span>
            </span>
          )}
          {forecastIncomplete && (
            <span className="text-[var(--warn)]">
              forecast incomplete
            </span>
          )}
          {!hasUnapproved && !forecastIncomplete && (
            <span className="text-[var(--text-muted)]/70">no action required</span>
          )}
        </div>
        <span className="inline-flex items-center gap-1 text-[var(--brand-navy)] font-medium opacity-70 group-hover:opacity-100 transition-opacity">
          Open
          <ArrowUpRight className="h-3 w-3" strokeWidth={2.5} />
        </span>
      </div>
    </Link>
  );
}

function SecondaryMetric({
  label,
  value,
  sub,
  subTone,
  title,
}: {
  label: string;
  value: string;
  sub?: string;
  subTone?: 'warn';
  title?: string;
}) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-semibold">
        {label}
      </div>
      <div
        className="mt-1 text-lg font-semibold tabular text-[var(--text)] leading-tight"
        title={title}
      >
        {value}
      </div>
      {sub && (
        <div
          className={`mt-0.5 text-[10px] ${
            subTone === 'warn' ? 'text-[var(--warn)]' : 'text-[var(--text-muted)]'
          }`}
        >
          {sub}
        </div>
      )}
    </div>
  );
}

function PrimaryGap({ gap }: { gap: number }) {
  const isOver = gap > 0.5;
  const isUnder = gap < -0.5;
  const tone = isOver
    ? 'text-[var(--over)]'
    : isUnder
      ? 'text-[var(--under)]'
      : 'text-[var(--text-muted)]';
  const label = isOver
    ? 'Forecast Gap'
    : isUnder
      ? 'Forecast Under'
      : 'Forecast Gap';
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-semibold">
        {label}
      </div>
      <div
        className={`mt-1 text-lg font-semibold tabular leading-tight ${tone}`}
        title={formatMoney(gap)}
      >
        {formatMoneyShortSigned(gap)}
      </div>
      <div className="mt-0.5 text-[10px] text-[var(--text-muted)]">
        FAC − committed
      </div>
    </div>
  );
}

function ScopePanelView({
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
      className={`rounded-md border p-3 ${
        emphasis && hasData ? 'ring-1 ring-[var(--scope-2027-border)]' : ''
      }`}
      style={{ background: bg, borderColor: border }}
    >
      <div
        className="text-[9px] uppercase tracking-widest font-semibold mb-2"
        style={{ color: labelColor }}
      >
        {label}
      </div>
      {hasData ? (
        <div className="space-y-1 text-[11px]">
          <ScopeLine label="Revised" value={panel.revised} />
          <ScopeLine label="Incurred" value={panel.incurred} />
          <ScopeLine label="Forecast" value={panel.forecast} bold />
          <ScopeLine
            label="Variance"
            value={panel.variance}
            signed
            tone={
              panel.variance != null && panel.variance < -0.5
                ? 'over'
                : panel.variance != null && panel.variance > 0.5
                  ? 'under'
                  : undefined
            }
          />
        </div>
      ) : (
        <div className="text-[11px] text-[var(--text-muted)] italic leading-snug py-1">
          {isForward
            ? source === 'sureline-ewps'
              ? 'No 2027 EWPs recorded'
              : 'No 2027 scope identified'
            : source === 'sureline-ewps'
              ? 'No 2026 EWPs recorded'
              : '—'}
        </div>
      )}
    </div>
  );
}

function ScopeLine({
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
      <span className="text-[var(--text-muted)]">{label}</span>
      <span
        className={`tabular ${bold ? 'font-semibold' : ''} ${toneClass}`}
        title={value != null ? formatMoney(value) : undefined}
      >
        {value == null
          ? '—'
          : signed
            ? formatMoneyShortSigned(value)
            : formatMoneyShort(value)}
      </span>
    </div>
  );
}
