import { StatTile } from '@/components/ui/Primitives';
import { formatMoney, formatMoneyShort, formatMoneyShortSigned } from '@/lib/money';
import type { DashboardTotals, ForecastRollup } from '@/lib/dashboard';

/* --------------------------------------------------------------------------
   Dashboard Section A — Life-of-project financial position.

   Headline for the whole program: five KPI tiles plus a commitment-vs-FAC
   coverage bar. The forecast commitment gap is emphasised (orange border)
   because it is the number that drives procurement action.

   This replaces the generic KpiCards which blurred "LEM-to-Date" and
   "Remaining" in a way that hid the question project controls actually
   asks: how much authorised PO value are we still short against what we
   are forecast to spend.
   -------------------------------------------------------------------------- */

export function ProgramPositionHeader({
  totals,
  forecast,
}: {
  totals: DashboardTotals;
  forecast: ForecastRollup;
}) {
  const committed = totals.totalCommitted;
  const incurred = totals.totalLem;
  const fac = forecast.totalFac;
  const gap = fac - committed;
  const coverage = fac > 0 ? (committed / fac) * 100 : 0;
  const forecastedShare =
    forecast.totalPos > 0 ? forecast.forecastedCount / forecast.totalPos : 0;
  const coverageTone: 'over' | 'under' | 'neutral' =
    gap > 0.5 ? 'over' : gap < -0.5 ? 'under' : 'neutral';

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <StatTile
          label="Authorized PO Commitment"
          value={formatMoney(committed)}
          sub={`${totals.activePoCount} PO${totals.activePoCount === 1 ? '' : 's'} · ${totals.activeVendorCount} vendors`}
        />
        <StatTile
          label="Total Incurred"
          value={formatMoney(incurred)}
          sub={`${formatPctFromCommitted(incurred, committed)} of commitment`}
        />
        <StatTile
          label="Forecast at Completion"
          value={formatMoney(fac)}
          sub={
            forecast.forecastedCount === 0
              ? `0 of ${forecast.totalPos} POs forecast`
              : forecastedShare >= 0.999
                ? 'all POs forecast'
                : `${forecast.forecastedCount}/${forecast.totalPos} POs forecast`
          }
        />
        <StatTile
          label="Forecast Commitment Gap"
          value={formatMoneyShortSigned(gap)}
          sub={
            gap > 0.5
              ? 'FAC exceeds commitment'
              : gap < -0.5
                ? 'FAC below commitment'
                : 'FAC = commitment'
          }
          tone={coverageTone}
          emphasis
        />
        <StatTile
          label="Forecast Coverage"
          value={`${(forecastedShare * 100).toFixed(0)}%`}
          sub={
            forecastedShare >= 0.999
              ? 'full forecast coverage'
              : `${forecast.totalPos - forecast.forecastedCount} POs fall back to committed`
          }
          tone={forecastedShare < 1 ? 'warn' : 'neutral'}
        />
      </div>

      {/* Commitment coverage bar: committed portion (green) + forecast-gap
          portion (red). Reads "70% committed vs FAC · +$19.7M gap" so the
          reader sees both what is covered and what isn't. */}
      {fac > 0 && (
        <CoverageBar
          committed={committed}
          incurred={incurred}
          fac={fac}
          gap={gap}
          coverage={coverage}
        />
      )}
    </div>
  );
}

function CoverageBar({
  committed,
  incurred,
  fac,
  gap,
  coverage,
}: {
  committed: number;
  incurred: number;
  fac: number;
  gap: number;
  coverage: number;
}) {
  // Width calculation: committed covers `coverage%`, gap covers the rest
  // when gap > 0. When FAC <= committed, the whole bar is under-tone.
  const coverageWidth = Math.min(100, Math.max(2, coverage));
  const gapWidth = Math.max(0, 100 - coverageWidth);
  const incurredWithinCommitted =
    committed > 0 ? Math.min(100, (incurred / committed) * 100) : 0;

  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-5 py-4">
      <div className="flex items-baseline justify-between mb-2">
        <h3 className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-semibold">
          Commitment vs Forecast at Completion
        </h3>
        <span
          className="text-[11px] text-[var(--text-muted)] tabular"
          title={`Exact: ${formatMoney(fac)} FAC`}
        >
          {formatMoneyShort(fac)} FAC
        </span>
      </div>
      <div className="h-2.5 rounded-full bg-[var(--surface-2)] overflow-hidden flex">
        {/* Committed portion -- within it, incurred is a darker overlay */}
        <div
          className="h-full relative"
          style={{ width: `${coverageWidth}%`, background: 'var(--under)' }}
          title={`${coverage.toFixed(1)}% of FAC is covered by authorised commitment`}
        >
          <div
            className="absolute inset-y-0 left-0"
            style={{
              width: `${incurredWithinCommitted}%`,
              background: 'var(--brand-navy)',
              opacity: 0.6,
            }}
            title={`Incurred: ${formatMoney(incurred)}`}
          />
        </div>
        {/* Forecast gap -- orange/red portion */}
        {gapWidth > 0 && (
          <div
            className="h-full"
            style={{ width: `${gapWidth}%`, background: 'var(--over)' }}
            title={`Forecast gap: ${formatMoney(gap)} of FAC is not yet covered by commitment`}
          />
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between text-[11px] text-[var(--text-muted)] gap-2">
        <span>
          <span className="tabular font-medium text-[var(--text)]">
            {coverage.toFixed(1)}%
          </span>{' '}
          committed vs FAC
        </span>
        {gap > 0.5 ? (
          <span className="text-[var(--over)] font-medium tabular">
            +{formatMoneyShort(gap)} gap
          </span>
        ) : gap < -0.5 ? (
          <span className="text-[var(--under)] font-medium tabular">
            {formatMoneyShort(Math.abs(gap))} under FAC
          </span>
        ) : (
          <span>on budget</span>
        )}
      </div>
    </div>
  );
}

function formatPctFromCommitted(incurred: number, committed: number): string {
  if (committed <= 0) return '—';
  return `${((incurred / committed) * 100).toFixed(1)}%`;
}
