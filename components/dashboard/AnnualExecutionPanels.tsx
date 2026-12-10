import { formatMoney, formatMoneyShort, formatMoneyShortSigned } from '@/lib/money';
import type { ProgramScopeTotals } from '@/lib/vendorScope';

/* --------------------------------------------------------------------------
   Dashboard Section B — Annual execution summary.

   Two large panels, side-by-side: 2026 Construction Closeout (neutral
   grey) and 2027 Forward Execution (navy-tinted). Each surfaces the
   handful of numbers project-controls users ask about weekly:

     2026: Revised · Incurred · Remaining · FAC · Variance
     2027: Forecast · Committed · Incurred · Additional required

   Scope totals come from lib/vendorScope.aggregateProgramScope which
   already respects Sureline's EWP-level split. For non-Sureline vendors,
   every PO today is 2026 by default, so the 2027 side legitimately
   shows only Sureline's forward scope.
   -------------------------------------------------------------------------- */

export function AnnualExecutionPanels({
  scope,
}: {
  scope: ProgramScopeTotals;
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <ClosoutPanel scope={scope} />
      <ExecutionPanel scope={scope} />
    </div>
  );
}

function ClosoutPanel({ scope }: { scope: ProgramScopeTotals }) {
  const p = scope.y2026;
  const hasData = p.revised != null || p.incurred != null;
  return (
    <section
      className="rounded-lg border p-5"
      style={{
        background: 'var(--scope-2026-bg)',
        borderColor: 'var(--scope-2026-border)',
      }}
    >
      <PanelHeader
        label="2026 Construction Closeout"
        sub={`${scope.y2026Count} vendor${scope.y2026Count === 1 ? '' : 's'} with 2026 scope`}
        color="var(--scope-2026-text)"
      />
      {hasData ? (
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
          <Line label="Revised budget" value={p.revised} />
          <Line label="Incurred to date" value={p.incurred} />
          <Line label="Remaining forecast work" value={p.remaining} />
          <Line label="Final cost forecast" value={p.forecast} bold />
          <Line
            label="Variance (revised − forecast)"
            value={p.variance}
            signed
            tone={
              p.variance != null && p.variance < -0.5
                ? 'over'
                : p.variance != null && p.variance > 0.5
                  ? 'under'
                  : undefined
            }
            span={2}
          />
        </dl>
      ) : (
        <p className="mt-4 text-sm text-[var(--text-muted)] italic">
          No 2026 scope recorded yet.
        </p>
      )}
    </section>
  );
}

function ExecutionPanel({ scope }: { scope: ProgramScopeTotals }) {
  const p = scope.y2027;
  const hasData = p.revised != null || p.incurred != null || p.forecast != null;
  const additionalRequired =
    p.forecast != null && p.revised != null
      ? Math.max(0, p.forecast - p.revised)
      : null;
  const coverage =
    p.forecast != null && p.forecast > 0 && p.revised != null
      ? (p.revised / p.forecast) * 100
      : null;
  return (
    <section
      className={`rounded-lg border p-5 ${hasData ? 'ring-1 ring-[var(--scope-2027-border)]' : ''}`}
      style={{
        background: 'var(--scope-2027-bg)',
        borderColor: 'var(--scope-2027-border)',
      }}
    >
      <PanelHeader
        label="2027 Forward Execution"
        sub={
          scope.y2027Count > 0
            ? `${scope.y2027Count} vendor${scope.y2027Count === 1 ? '' : 's'} with 2027 scope`
            : 'No 2027 scope identified yet'
        }
        color="var(--scope-2027-text)"
      />
      {hasData ? (
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
          <Line label="Total forecast scope" value={p.forecast} bold />
          <Line label="Current commitment coverage" value={p.revised} />
          <Line label="Incurred to date" value={p.incurred} />
          <Line
            label="Additional commitment required"
            value={additionalRequired}
            tone={additionalRequired && additionalRequired > 0.5 ? 'over' : undefined}
          />
          <Line
            label="Coverage (commitment ÷ forecast)"
            value={coverage}
            suffix="%"
            precision={1}
            tone={coverage != null && coverage < 60 ? 'warn' : undefined}
            span={2}
          />
        </dl>
      ) : (
        <p className="mt-4 text-sm text-[var(--text-muted)] italic leading-relaxed">
          No 2027 scope identified yet. Panel will populate as new or extended
          POs are issued for forward execution, or as SureLine EWPs tagged
          2027 arrive through the daily sync.
        </p>
      )}
    </section>
  );
}

function PanelHeader({
  label,
  sub,
  color,
}: {
  label: string;
  sub: string;
  color: string;
}) {
  return (
    <header className="flex items-baseline justify-between gap-3">
      <h3
        className="text-[11px] uppercase tracking-widest font-semibold"
        style={{ color }}
      >
        {label}
      </h3>
      <span className="text-[11px] text-[var(--text-muted)]">{sub}</span>
    </header>
  );
}

function Line({
  label,
  value,
  bold,
  signed,
  suffix,
  precision,
  tone,
  span,
}: {
  label: string;
  value: number | null;
  bold?: boolean;
  signed?: boolean;
  suffix?: string;
  precision?: number;
  tone?: 'over' | 'under' | 'warn';
  /** 1 (default) = one grid cell; 2 = span both columns. */
  span?: number;
}) {
  const toneClass =
    tone === 'over'
      ? 'text-[var(--over)]'
      : tone === 'under'
        ? 'text-[var(--under)]'
        : tone === 'warn'
          ? 'text-[var(--warn)]'
          : 'text-[var(--text)]';

  const display = (() => {
    if (value == null) return '—';
    if (suffix === '%') return `${value.toFixed(precision ?? 1)}%`;
    if (signed) return formatMoneyShortSigned(value);
    return formatMoneyShort(value);
  })();

  return (
    <div
      className={`flex items-baseline justify-between gap-2 ${
        span === 2 ? 'col-span-2 pt-2 border-t border-[var(--border)]/50' : ''
      }`}
    >
      <dt className="text-[11px] text-[var(--text-muted)]">{label}</dt>
      <dd
        className={`tabular ${bold ? 'text-base font-semibold' : 'text-sm'} ${toneClass}`}
        title={value != null && suffix !== '%' ? formatMoney(value) : undefined}
      >
        {display}
      </dd>
    </div>
  );
}
