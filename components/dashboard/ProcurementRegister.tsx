import Link from 'next/link';
import { formatMoney, formatMoneyShort, formatMoneyShortSigned } from '@/lib/money';
import type { PoCommercial } from '@/lib/commercial';
import type { VendorSummary } from '@/lib/vendors';

/* --------------------------------------------------------------------------
   Dashboard Section D — Procurement attention register.

   Replaces the ticket drop zone that used to sit at the bottom of the
   dashboard. Shows the handful of POs most likely to need procurement
   action, with a suggested action per row derived from the data (NOT
   fabricated approval status).

   Ordered by largest forecast commitment gap first. Clicking a row
   jumps to that vendor's detail page. If every PO is tracking cleanly,
   renders an empty state rather than noise.
   -------------------------------------------------------------------------- */

const MAX_ROWS = 10;

type RegisterRow = {
  po: PoCommercial;
  vendorSlug: string;
  vendorName: string;
  gap: number;
  additionalRequired: number;
  action: string;
  severity: 'over' | 'warn';
};

export function ProcurementRegister({
  pos,
  vendors,
}: {
  pos: PoCommercial[];
  vendors: VendorSummary[];
}) {
  const slugByName = new Map(vendors.map((v) => [v.vendor_display_name, v.slug]));

  const rows = buildRows(pos, slugByName);

  return (
    <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)]">
      <header className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold tracking-wide uppercase text-[var(--text)]">
            Procurement Attention Register
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Largest commercial exposures ordered by forecast commitment gap. Suggested
            actions derived from live data, not confirmed approvals.
          </p>
        </div>
        <span className="shrink-0 tabular text-[11px] font-medium text-[var(--text-muted)] bg-[var(--surface-2)] px-2 py-0.5 rounded">
          {rows.length} {rows.length === 1 ? 'item' : 'items'}
        </span>
      </header>

      {rows.length === 0 ? (
        <div className="px-5 py-10 text-center text-sm text-[var(--text-muted)]">
          ✓ No outstanding procurement action across the active portfolio.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[var(--surface-2)] text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-semibold">
              <tr>
                <th className="text-left px-4 py-2">Vendor</th>
                <th className="text-left px-4 py-2">PO</th>
                <th className="text-right px-4 py-2">Commitment</th>
                <th className="text-right px-4 py-2">FAC</th>
                <th className="text-right px-4 py-2">Gap</th>
                <th className="text-right px-4 py-2">Addl Required</th>
                <th className="text-left px-4 py-2">Suggested Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {rows.map((r) => {
                const fac = r.po.lem; // fac defined below from pct_complete; but register uses gap from commercial
                return (
                  <tr
                    key={r.po.id}
                    className="hover:bg-[var(--surface-2)]/40 transition-colors"
                  >
                    <td className="px-4 py-2.5">
                      <Link
                        href={`/vendors?v=${encodeURIComponent(r.vendorSlug)}`}
                        className="text-[var(--text)] font-medium hover:text-[var(--brand-navy)] hover:underline"
                      >
                        {r.vendorName}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-[var(--text-muted)]">
                      {r.po.po_number}
                    </td>
                    <td
                      className="text-right px-4 py-2.5 tabular"
                      title={formatMoney(r.po.committed)}
                    >
                      {formatMoneyShort(r.po.committed)}
                    </td>
                    <td
                      className="text-right px-4 py-2.5 tabular"
                      title={formatMoney(facForPo(r.po))}
                    >
                      {formatMoneyShort(facForPo(r.po))}
                    </td>
                    <td
                      className={`text-right px-4 py-2.5 tabular font-semibold ${
                        r.severity === 'over' ? 'text-[var(--over)]' : 'text-[var(--warn)]'
                      }`}
                      title={formatMoney(r.gap)}
                    >
                      {formatMoneyShortSigned(r.gap)}
                    </td>
                    <td
                      className="text-right px-4 py-2.5 tabular"
                      title={formatMoney(r.additionalRequired)}
                    >
                      {r.additionalRequired > 0.5
                        ? formatMoneyShort(r.additionalRequired)
                        : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-[var(--text-muted)]">
                      {r.action}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function facForPo(po: PoCommercial): number {
  const pct = po.percent_complete;
  if (pct != null && pct > 0 && po.lem > 0) return po.lem / (pct / 100);
  return po.committed; // falls back to committed when not forecastable
}

function buildRows(
  pos: PoCommercial[],
  slugByName: Map<string, string>,
): RegisterRow[] {
  const candidates: RegisterRow[] = [];
  for (const po of pos) {
    const fac = facForPo(po);
    const gap = fac - po.committed;
    const additionalRequired = Math.max(0, gap);
    const overCommitted = po.lem > po.committed + 0.5;
    const noForecast = po.percent_complete == null || po.percent_complete <= 0;

    let action: string | null = null;
    let severity: 'over' | 'warn' = 'warn';

    if (gap > 0.5) {
      action = po.scope_year === 2027
        ? 'Review 2027 commitment requirements'
        : 'Review closeout change order';
      severity = 'over';
    } else if (overCommitted) {
      action = 'Review PO amendment';
      severity = 'over';
    } else if (noForecast && po.committed > 50_000) {
      // Don't flood the register with every tiny no-forecast PO -- only
      // surface the ones material enough to matter.
      action = 'Validate forecast';
      severity = 'warn';
    } else {
      continue; // nothing to surface
    }

    candidates.push({
      po,
      vendorSlug: slugByName.get(po.vendor_display_name) ?? '',
      vendorName: po.vendor_display_name,
      gap,
      additionalRequired,
      action,
      severity,
    });
  }
  // Sort: severity:over first, then by largest gap
  candidates.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'over' ? -1 : 1;
    return b.gap - a.gap;
  });
  return candidates.slice(0, MAX_ROWS);
}
