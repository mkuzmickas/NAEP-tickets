import { createClient } from '@/lib/supabase/server';
import { paginateQuery } from '@/lib/supabase/paginate';

/**
 * Shared commercial-aggregation primitives. Dashboard, Vendors, Vendor
 * Detail, Forecast and Print all read through this file so they can
 * never disagree about what "LEM-to-date", "incurred" or "remaining"
 * mean.
 *
 * Before this module existed:
 *   - Dashboard read v_active_po_summary (a view that pre-dates the
 *     ap_invoiced_amount override mechanism) and reported LEM-to-date
 *     as sum(tickets) only.
 *   - Vendors read service_pos + tickets directly and reported LEM as
 *     max(sum(tickets), ap_invoiced_amount) per PO.
 * The two numbers diverged by the size of every cost-report upload and
 * every program sync -- Dec 10 2026 gap was approximately $9.27M.
 *
 * This module is the single source of truth. Add new consumers here
 * rather than re-deriving in the page layer.
 *
 * Money values are dollars (numeric(14,2) in Postgres). Spec section 8
 * formula names are reproduced literally so they can be grepped for.
 */

/* ------------------------------------------------------------------ *
 *  Per-PO primitive: LEM and derived fields
 * ------------------------------------------------------------------ */

export type PoCommercial = {
  id: string;
  po_number: string;
  vendor_display_name: string;
  scope: string | null;
  task_wbs: string | null;
  project_cost_code: string | null;
  vendor_job_ref: string | null;
  scope_year: number | null;
  committed: number;
  ap_invoiced: number;
  ticket_sum: number;
  ticket_count: number;
  /** max(ticket_sum, ap_invoiced). The authoritative LEM per PO. */
  lem: number;
  remaining: number;
  pct_used: number;
  vendor_system_incurred: number | null;
  vendor_gap: number | null;
  percent_complete: number | null;
  baseline_budget: number | null;
  revised_budget: number | null;
};

/**
 * LEM-to-date for a single PO. max(sum of non-rejected tickets, the
 * override value in ap_invoiced_amount). The override wins for cost-
 * report and program-sync vendors; the ticket sum wins for ticket-
 * driven vendors with no override.
 */
export function lemForPo(ticketSum: number, apInvoiced: number): number {
  return Math.max(ticketSum, apInvoiced);
}

/* ------------------------------------------------------------------ *
 *  Spec section 8 formulas. Reproduced verbatim as function names so
 *  grep hits the spec and the implementation together. All inputs and
 *  outputs are dollars.
 * ------------------------------------------------------------------ */

/** Forecast Remaining Work = FAC - Incurred Cost */
export function forecastRemainingWork(
  fac: number | null,
  incurred: number,
): number | null {
  if (fac == null) return null;
  return fac - incurred;
}

/** Remaining PO Commitment = Current PO Commitment - Incurred Cost */
export function remainingPoCommitment(
  committed: number,
  incurred: number,
): number {
  return committed - incurred;
}

/** Forecast Commitment Variance = FAC - Current PO Commitment.
 *  Positive means forecast exceeds commitment (funding gap). */
export function forecastCommitmentVariance(
  fac: number | null,
  committed: number,
): number | null {
  if (fac == null) return null;
  return fac - committed;
}

/** Additional Commitment Required = MAX(0, FAC - Current PO Commitment) */
export function additionalCommitmentRequired(
  fac: number | null,
  committed: number,
): number | null {
  if (fac == null) return null;
  return Math.max(0, fac - committed);
}

/** Residual Uncovered Scope =
 *    MAX(0, Additional Commitment Required - Eligible Pending CO Coverage)
 *  Pending CO coverage must be attributable to the same scope and not
 *  already included in the current authorized commitment -- the caller
 *  is responsible for enforcing that. */
export function residualUncoveredScope(
  additionalRequired: number | null,
  eligiblePendingCoCoverage: number,
): number | null {
  if (additionalRequired == null) return null;
  return Math.max(0, additionalRequired - eligiblePendingCoCoverage);
}

/** Flag cases where FAC < incurred for human review. The forecast
 *  believes the job is done AND under-cost, which is either an
 *  excellent close-out or a stale percent_complete that needs
 *  refreshing. Either way worth surfacing. */
export function facLessThanIncurred(
  fac: number | null,
  incurred: number,
): boolean {
  return fac != null && fac < incurred - 0.5;
}

/* ------------------------------------------------------------------ *
 *  Fetchers. One per use case; all read the same two tables and apply
 *  the same LEM rule.
 * ------------------------------------------------------------------ */

type RawPo = {
  id: string;
  po_number: string;
  vendor_display_name: string;
  scope: string | null;
  task_wbs: string | null;
  project_cost_code: string | null;
  vendor_job_ref: string | null;
  scope_year: number | null;
  committed_amount: string | number;
  ap_invoiced_amount: string | number | null;
  vendor_system_incurred: string | number | null;
  percent_complete: string | number | null;
  baseline_budget: string | number | null;
  revised_budget: string | number | null;
};

type RawTicket = { po_id: string; face_value: string | number };

function n(v: string | number | null | undefined): number {
  if (v == null || v === '') return 0;
  const x = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(x) ? x : 0;
}

function nn(v: string | number | null | undefined): number | null {
  if (v == null || v === '') return null;
  const x = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(x) ? x : null;
}

/**
 * Every PO in service_pos with its LEM, ticket counts and derived
 * fields pre-computed. Caller filters for "active" / "all" etc.
 */
export async function getAllPosCommercial(): Promise<PoCommercial[]> {
  const supabase = createClient();

  const [posRes, ticketRows] = await Promise.all([
    supabase
      .from('service_pos')
      .select(
        'id, po_number, vendor_display_name, scope, task_wbs, project_cost_code, vendor_job_ref, scope_year, committed_amount, ap_invoiced_amount, vendor_system_incurred, percent_complete, baseline_budget, revised_budget',
      ),
    paginateQuery<RawTicket>((from, to) =>
      supabase
        .from('tickets')
        .select('po_id, face_value')
        .neq('status', 'rejected')
        .range(from, to),
    ),
  ]);

  if (posRes.error) throw posRes.error;

  const sumByPo = new Map<string, { sum: number; count: number }>();
  for (const t of ticketRows) {
    const prev = sumByPo.get(t.po_id);
    const face = n(t.face_value);
    if (prev) {
      prev.sum += face;
      prev.count += 1;
    } else {
      sumByPo.set(t.po_id, { sum: face, count: 1 });
    }
  }

  const rows = (posRes.data ?? []) as RawPo[];
  return rows.map((p) => {
    const bucket = sumByPo.get(p.id);
    const ticket_sum = bucket?.sum ?? 0;
    const ticket_count = bucket?.count ?? 0;
    const committed = n(p.committed_amount);
    const ap_invoiced = n(p.ap_invoiced_amount);
    const lem = lemForPo(ticket_sum, ap_invoiced);
    const remaining = committed - lem;
    const pct_used = committed > 0 ? (lem / committed) * 100 : 0;
    const vendor_system_incurred = nn(p.vendor_system_incurred);
    const vendor_gap =
      vendor_system_incurred == null ? null : vendor_system_incurred - lem;
    return {
      id: p.id,
      po_number: p.po_number,
      vendor_display_name: p.vendor_display_name,
      scope: p.scope,
      task_wbs: p.task_wbs,
      project_cost_code: p.project_cost_code,
      vendor_job_ref: p.vendor_job_ref,
      scope_year: p.scope_year,
      committed,
      ap_invoiced,
      ticket_sum,
      ticket_count,
      lem,
      remaining,
      pct_used,
      vendor_system_incurred,
      vendor_gap,
      percent_complete: nn(p.percent_complete),
      baseline_budget: nn(p.baseline_budget),
      revised_budget: nn(p.revised_budget),
    };
  });
}

/**
 * "Active" filter replacing the one the v_active_po_summary view used
 * to apply. A PO counts as active if ANY of:
 *   - it has at least one non-rejected ticket
 *   - it has a non-zero ap_invoiced_amount (cost-report / program-sync
 *     vendors have no tickets but real incurred cost; the old view
 *     dropped these entirely)
 *   - it has a non-zero committed_amount (an authorized PO with no
 *     activity yet is still a live commitment on the dashboard)
 *
 * Reference-only rows with zero committed and zero activity stay out
 * of the active roll-up -- that is the whole point of having the
 * filter at all.
 *
 * NOTE: the old v_active_po_summary view also admitted POs on the
 * strength of a manual_active_override flag. That flag's column cannot
 * be reliably SELECTed from this Supabase project (PostgREST reports
 * `column service_pos.manual_active_override does not exist`, despite
 * migration 0005 having added it -- schema-cache drift of some kind).
 * The flag is omitted here; the three remaining conditions cover every
 * realistic active PO on the project today. If the dashboard ever
 * needs to admit a zero-dollar-zero-activity PO on the flag alone,
 * fix the underlying schema inconsistency and add the condition back.
 */
export function isActivePo(p: PoCommercial): boolean {
  return (
    p.ticket_count > 0 ||
    p.ap_invoiced > 0 ||
    p.committed > 0
  );
}
