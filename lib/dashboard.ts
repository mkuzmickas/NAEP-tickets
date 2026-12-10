import { createClient } from '@/lib/supabase/server';
import { paginateQuery } from '@/lib/supabase/paginate';
import type { ActivePoSummary } from '@/types/database';
import { forecastContribution, getForecastPos } from '@/lib/forecast';
import { getAllPosCommercial, isActivePo } from '@/lib/commercial';

/**
 * Active-PO roll-up for the Dashboard. Previously read v_active_po_summary,
 * which only knew about tickets and so under-reported LEM by the full value
 * of every cost-report upload and every program sync -- the Dec 10 2026
 * discrepancy vs the Vendors page was ~$9.27M.
 *
 * Now composed from lib/commercial.getAllPosCommercial() -- same LEM
 * formula max(tickets, ap_invoiced) that the Vendors page uses. One
 * source of truth. The v_active_po_summary view still exists for other
 * (currently unknown) consumers and can be dropped in a cleanup
 * migration once we are confident nothing else reads it.
 */
export async function getActivePoSummary(): Promise<ActivePoSummary[]> {
  const rows = await getAllPosCommercial();
  return rows
    .filter(isActivePo)
    .sort((a, b) => b.pct_used - a.pct_used)
    .map((p) => ({
      id: p.id,
      po_number: p.po_number,
      vendor_display_name: p.vendor_display_name,
      scope: p.scope,
      task_wbs: p.task_wbs,
      project_cost_code: p.project_cost_code,
      committed: p.committed,
      lem_to_date: p.lem,
      remaining: p.remaining,
      pct_used: p.pct_used,
      ticket_count: p.ticket_count,
      vendor_system_incurred: p.vendor_system_incurred,
      vendor_gap: p.vendor_gap,
      vendor_job_ref: p.vendor_job_ref,
    }));
}

export type CashFlowPoint = { date: string; value: number };

type RawCashFlow = { ticket_date: string; face_value: string | number };

export async function getCashFlow(): Promise<CashFlowPoint[]> {
  const supabase = createClient();
  const rows = await paginateQuery<RawCashFlow>((from, to) =>
    supabase
      .from('tickets')
      .select('ticket_date, face_value')
      .neq('status', 'rejected')
      .order('ticket_date', { ascending: true })
      .range(from, to)
  );
  return rows.map((r) => ({
    date: r.ticket_date,
    value: Number(r.face_value),
  }));
}

export type DashboardTotals = {
  totalLem: number;
  totalCommitted: number;
  totalRemaining: number;
  totalTickets: number;
  activePoCount: number;
  activeVendorCount: number;
  pctOfActiveCommitment: number;
};

/** Rolled-up Forecast at Completion across every PO. Forecasted POs use
 *  their FAC; unforecasted POs contribute their committed value. Same
 *  contribution rule as the Forecast page's footer row and the vendor
 *  card FAC number, so numbers reconcile everywhere. */
export type ForecastRollup = {
  totalFac: number;
  /** Number of POs with a percent_complete > 0 populated. */
  forecastedCount: number;
  totalPos: number;
};

export async function getForecastRollup(): Promise<ForecastRollup> {
  const pos = await getForecastPos();
  const totalFac = pos.reduce((s, p) => s + forecastContribution(p), 0);
  const forecastedCount = pos.filter((p) => p.fac != null).length;
  return { totalFac, forecastedCount, totalPos: pos.length };
}

export function computeTotals(rows: ActivePoSummary[]): DashboardTotals {
  const totalLem = rows.reduce((sum, r) => sum + r.lem_to_date, 0);
  const totalCommitted = rows.reduce((sum, r) => sum + r.committed, 0);
  const totalRemaining = rows.reduce((sum, r) => sum + r.remaining, 0);
  const totalTickets = rows.reduce((sum, r) => sum + r.ticket_count, 0);
  const activePoCount = rows.length;
  const activeVendorCount = new Set(rows.map((r) => r.vendor_display_name)).size;
  const pctOfActiveCommitment =
    totalCommitted > 0 ? (totalLem / totalCommitted) * 100 : 0;
  return {
    totalLem,
    totalCommitted,
    totalRemaining,
    totalTickets,
    activePoCount,
    activeVendorCount,
    pctOfActiveCommitment,
  };
}
