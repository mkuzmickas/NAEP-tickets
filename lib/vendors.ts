import { createClient } from '@/lib/supabase/server';
import { paginateQuery } from '@/lib/supabase/paginate';
import { computeFac, forecastContribution } from '@/lib/forecast';
import {
  ewpForTicket,
  isMultipleEwpTicket,
  stripDatePrefix,
} from '@/lib/ewp/ticket-ewp';

export type TicketBrief = {
  id: string;
  ticket_number: string;
  /** Ticket number with any leading date prefix + the `SL26-` prefix
   *  stripped — matches how the Ticket Map renders chips. */
  ticket_number_short: string;
  ticket_date: string;
  face_value: number;
  status: 'pending' | 'invoiced' | 'rejected';
  /** Client-side approval status from Aimsio. Drives the chip green/red
   *  colouring on the EWP-broken-down PO cards (same rule as Ticket Map). */
  approval_status: string | null;
  approved: boolean;
  /** EWP roll-up for tickets on PO 2001285; whole-PO EWP 11 for 2001271;
   *  null everywhere else. Re-derived at read time from the code map so
   *  edits to TICKET_EWP take effect on the next page load. */
  ewp_no: number | null;
  is_multiple_ewp: boolean;
};

export type PoWithTickets = {
  id: string;
  po_number: string;
  scope: string | null;
  project_cost_code: string | null;
  vendor_job_ref: string | null;
  committed: number;
  lem: number;
  /** Baseline budget from the vendor's Rev.0 EWP estimates. Null when
   *  the vendor isn't managed on a baseline/revised model (every vendor
   *  except Sureline today). */
  baseline_budget: number | null;
  /** Baseline + approved COs + approved trends. Null for vendors not on
   *  the baseline/revised model. Driven from the vendor's own portal and
   *  refreshed weekly via SQL. */
  revised_budget: number | null;
  vendor_system_incurred: number | null;
  vendor_gap: number | null;
  percent_complete: number | null;
  /** LEM ÷ (% complete/100). Null when %complete is null or 0. */
  forecast: number | null;
  /** True for POs that carry the "tracked by EWP" amber badge on the
   *  vendor detail card — 2001285 (per-ticket EWP) and 2001271 (whole-
   *  PO EWP 11). */
  ewp_tracked: boolean;
  /** True only for POs whose vendor detail card renders EWP sub-bucket
   *  boxes instead of a flat chip row. Right now: 2001285 only. */
  is_ewp_broken_down: boolean;
  /** Date this PO's ticket list was last cross-checked against the
   *  vendor's authoritative ticket log (null when never reconciled).
   *  Set by the wipe-and-reload script that loads a golden base log. */
  reconciled_at: string | null;
  /** Construction scope year this PO belongs to. Every PO in the system
   *  as of 2026-12-10 is 2026; 2027 lands as new POs are issued. Null
   *  means "not allocated" -- a legitimate display state, not a bug. */
  scope_year: number | null;
  tickets: TicketBrief[];
};

export type VendorSummary = {
  slug: string;
  vendor_display_name: string;
  vendor_legal_name: string;
  po_count: number;
  total_committed: number;
  total_lem: number;
  total_pending_value: number;
  ticket_count: number;
  approved_count: number;
  pending_count: number;
  /** Σ forecastContribution across every PO — FAC where forecasted,
   *  committed where not. Matches the dashboard rollup rule. */
  total_forecast: number;
  /** Number of POs on this vendor with a real forecast (percent_complete > 0). */
  forecasted_po_count: number;
  /** Σ baseline_budget across POs that have it set. Null when no PO on
   *  this vendor is on the baseline/revised model — the vendor-page UI
   *  uses that to decide whether to render the Baseline / Revised tiles. */
  total_baseline_budget: number | null;
  /** Σ revised_budget across POs that have it set. Null for vendors not
   *  on the baseline/revised model. */
  total_revised_budget: number | null;
  last_ticket_date: string | null;
  /** MAX(reconciled_at) across the vendor's POs. Null when no PO on this
   *  vendor has ever been reconciled; the vendor-card / detail-header UI
   *  uses that to decide whether to render the "Reconciled with vendor
   *  as of ..." line at all. */
  vendor_reconciled_at: string | null;
  pos: PoWithTickets[];
};

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

type RawPo = {
  id: string;
  po_number: string;
  vendor_display_name: string;
  vendor_legal_name: string;
  scope: string | null;
  project_cost_code: string | null;
  vendor_job_ref: string | null;
  committed_amount: string | number;
  ap_invoiced_amount: string | number;
  baseline_budget: string | number | null;
  revised_budget: string | number | null;
  vendor_system_incurred: string | number | null;
  percent_complete: string | number | null;
  reconciled_at: string | null;
  scope_year: number | null;
};

type RawTicket = {
  id: string;
  po_id: string;
  ticket_number: string;
  ticket_date: string;
  face_value: string | number;
  status: 'pending' | 'invoiced' | 'rejected';
  approval_status: string | null;
  ewp_no: number | null;
};

const EWP_TRACKED_POS = new Set(['PUR-6540-2001285', 'PUR-6540-2001271']);
const EWP_BROKEN_DOWN_POS = new Set(['PUR-6540-2001285']);

/** Trim the leading date prefix and the `SL26-` marker so chips read as
 *  `101-000-001` instead of the full stored string. */
function shortTicketNumber(ticketNumber: string): string {
  const base = stripDatePrefix(ticketNumber);
  return base.startsWith('SL26-') ? base.slice(5) : base;
}

export async function getAllVendors(): Promise<VendorSummary[]> {
  const supabase = createClient();

  const [posRes, rawTickets] = await Promise.all([
    supabase
      .from('service_pos')
      .select(
        'id, po_number, vendor_display_name, vendor_legal_name, scope, project_cost_code, vendor_job_ref, committed_amount, ap_invoiced_amount, baseline_budget, revised_budget, vendor_system_incurred, percent_complete, reconciled_at, scope_year'
      ),
    paginateQuery<RawTicket>((from, to) =>
      supabase
        .from('tickets')
        .select(
          'id, po_id, ticket_number, ticket_date, face_value, status, approval_status, ewp_no'
        )
        .neq('status', 'rejected')
        .order('ticket_date', { ascending: true })
        .range(from, to)
    ),
  ]);

  if (posRes.error) throw posRes.error;

  // po_id → po_number so we can apply the whole-PO EWP rules and the
  // per-ticket code map at read time (same behaviour as the Ticket Map).
  const poNumberById = new Map<string, string>();
  for (const p of (posRes.data ?? []) as RawPo[]) {
    poNumberById.set(p.id, p.po_number);
  }

  const ticketsByPo = new Map<string, TicketBrief[]>();
  for (const t of rawTickets) {
    const poNumber = poNumberById.get(t.po_id) ?? '';
    // 2001285 tickets read their EWP + multiple flag from the code map
    // (authoritative). Other POs trust the DB value — 2001271 was
    // stamped at insert time, everything else stays null.
    const isMultiple = isMultipleEwpTicket(poNumber, t.ticket_number);
    const codeEwp =
      poNumber === 'PUR-6540-2001285'
        ? ewpForTicket(poNumber, t.ticket_number)
        : t.ewp_no;

    const arr = ticketsByPo.get(t.po_id) ?? [];
    arr.push({
      id: t.id,
      ticket_number: t.ticket_number,
      ticket_number_short: shortTicketNumber(t.ticket_number),
      ticket_date: t.ticket_date,
      face_value: Number(t.face_value),
      status: t.status,
      approval_status: t.approval_status,
      // Vendor Detail chip colour is status-based on purpose: it always
      // agrees with the "APPROVED BY ENBRIDGE" aggregate at the top of the
      // card (which is also status-based) so a chip's green/red never
      // contradicts the count. Every write path already sets status
      // correctly — the Aimsio CSV import translates approval_status ->
      // status ('Approved by Client/PM' -> invoiced, else -> pending),
      // and PDF/manual uploads carry an explicit status directly.
      //
      // Ticket Map (lib/ticketMap.ts) keeps a stricter approval_status-only
      // rule per spec §3.2 so the two-portal parity with SureLine holds.
      approved: t.status === 'invoiced',
      ewp_no: isMultiple ? null : codeEwp,
      is_multiple_ewp: isMultiple,
    });
    ticketsByPo.set(t.po_id, arr);
  }

  const posByVendor = new Map<string, VendorSummary>();
  for (const p of (posRes.data ?? []) as RawPo[]) {
    const tickets = ticketsByPo.get(p.id) ?? [];
    const committed = Number(p.committed_amount);
    // LEM-to-Date = max(tickets_sum, ap_invoiced_amount). Vendors fall
    // into two groups:
    //
    //   • Ticket-driven (Energetic, LaPrairie, Sureline, …): every LEM is
    //     uploaded as a ticket. ap_invoiced_amount stays at 0 and the sum
    //     of tickets is authoritative.
    //
    //   • Cost-report-driven (Medallion): no tickets, weekly cost reports
    //     write the full actuals into ap_invoiced_amount. A few of these
    //     POs still carry stale historical ticket rows from an earlier
    //     restore snapshot — the cost report supersedes them.
    //
    // Max picks the authoritative number in both cases without needing a
    // per-vendor flag: ticket-driven POs have max = tickets_sum, cost-
    // report POs have max = ap_invoiced_amount even when stale tickets
    // sit alongside. Only breaks if a vendor one day legitimately bills
    // tickets *and* a separate AP invoice (retainer + T&M); at that point
    // this logic needs revisiting.
    const apInvoiced = Number(p.ap_invoiced_amount ?? 0) || 0;
    const ticketLem = tickets.reduce((s, t) => s + t.face_value, 0);
    const lem = Math.max(ticketLem, apInvoiced);
    const vsi =
      p.vendor_system_incurred == null
        ? null
        : Number(p.vendor_system_incurred);
    const gap = vsi == null ? null : vsi - lem;

    const pct =
      p.percent_complete == null ? null : Number(p.percent_complete);
    const forecast = computeFac(lem, pct);

    const baseline =
      p.baseline_budget == null ? null : Number(p.baseline_budget);
    const revised =
      p.revised_budget == null ? null : Number(p.revised_budget);

    const po: PoWithTickets = {
      id: p.id,
      po_number: p.po_number,
      scope: p.scope,
      project_cost_code: p.project_cost_code,
      vendor_job_ref: p.vendor_job_ref,
      committed,
      lem,
      baseline_budget: baseline,
      revised_budget: revised,
      vendor_system_incurred: vsi,
      vendor_gap: gap,
      percent_complete: pct,
      forecast,
      ewp_tracked: EWP_TRACKED_POS.has(p.po_number),
      is_ewp_broken_down: EWP_BROKEN_DOWN_POS.has(p.po_number),
      reconciled_at: p.reconciled_at,
      scope_year: p.scope_year,
      tickets,
    };

    let v = posByVendor.get(p.vendor_display_name);
    if (!v) {
      v = {
        slug: slugify(p.vendor_display_name),
        vendor_display_name: p.vendor_display_name,
        vendor_legal_name: p.vendor_legal_name,
        po_count: 0,
        total_committed: 0,
        total_lem: 0,
        total_pending_value: 0,
        ticket_count: 0,
        approved_count: 0,
        pending_count: 0,
        total_forecast: 0,
        forecasted_po_count: 0,
        total_baseline_budget: null,
        total_revised_budget: null,
        last_ticket_date: null,
        vendor_reconciled_at: null,
        pos: [],
      };
      posByVendor.set(p.vendor_display_name, v);
    }
    v.po_count++;
    v.total_committed += committed;
    v.total_lem += lem;
    v.total_forecast += forecastContribution({ committed, lem, fac: forecast });
    if (forecast != null) v.forecasted_po_count++;
    // Baseline / revised stay null for vendors whose POs have no values —
    // promote the running total out of null the first time we see one, so
    // the vendor-page UI can key off null to decide whether to render
    // the two extra KPI tiles at all.
    if (baseline != null) {
      v.total_baseline_budget = (v.total_baseline_budget ?? 0) + baseline;
    }
    if (revised != null) {
      v.total_revised_budget = (v.total_revised_budget ?? 0) + revised;
    }
    v.ticket_count += tickets.length;
    v.approved_count += tickets.filter((t) => t.status === 'invoiced').length;
    v.pending_count += tickets.filter((t) => t.status === 'pending').length;
    v.total_pending_value += tickets
      .filter((t) => t.status === 'pending')
      .reduce((s, t) => s + t.face_value, 0);
    for (const t of tickets) {
      if (!v.last_ticket_date || t.ticket_date > v.last_ticket_date) {
        v.last_ticket_date = t.ticket_date;
      }
    }
    if (
      po.reconciled_at &&
      (!v.vendor_reconciled_at || po.reconciled_at > v.vendor_reconciled_at)
    ) {
      v.vendor_reconciled_at = po.reconciled_at;
    }
    v.pos.push(po);
  }

  for (const v of posByVendor.values()) {
    v.pos.sort((a, b) => b.committed - a.committed);
  }

  return Array.from(posByVendor.values()).sort(
    (a, b) => b.total_committed - a.total_committed
  );
}

export function findVendor(
  vendors: VendorSummary[],
  slug: string
): VendorSummary | null {
  return vendors.find((v) => v.slug === slug) ?? null;
}
