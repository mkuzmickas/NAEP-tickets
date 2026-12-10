import { getSurelineEwpBreakdown } from '@/lib/surelineEwp';
import type { VendorSummary } from '@/lib/vendors';

/**
 * Per-vendor annual scope breakdown for the redesigned Vendors overview.
 *
 * Every current PO in the project is scope_year = 2026 (per Mike's call
 * on 2026-12-10). So for every non-Sureline vendor today, the 2026
 * panel is just the vendor's overall totals and the 2027 panel is empty
 * ("No 2027 scope identified"). As real 2027 POs land -- whether brand
 * new or extensions on 2026 POs -- this file is the place to teach the
 * UI how to split them.
 *
 * Sureline is the exception: its single PO is 2026 at the PO level but
 * its EWP breakdown (mirrored from the SureLine portal) carries a real
 * scope_year per EWP. So for Sureline the 2026 / 2027 panels read from
 * sureline_ewp_breakdown, not from the vendor's PO totals.
 */

export type ScopePanel = {
  /** Budget authorised for this scope year. For Sureline: sum of
   *  budget_cents across EWPs in this year. For others: the vendor's
   *  revised_budget (fallback: committed) when 2026 and null when 2027.
   *  Null means "No scope identified" -- display accordingly. */
  revised: number | null;
  /** Incurred cost attributed to this scope year. For Sureline: sum of
   *  incurred_cents across EWPs in this year. */
  incurred: number | null;
  /** Forecast at completion for this scope year. For Sureline: sum of
   *  forecast_cents across EWPs in this year. */
  forecast: number | null;
  /** FAC - incurred -- forecast work remaining. */
  remaining: number | null;
  /** Revised - forecast -- positive means under budget, negative over. */
  variance: number | null;
};

export type VendorScopeBreakdown = {
  /** Is this vendor's scope split 2026-vs-2027 from real underlying data
   *  (i.e. Sureline with its per-EWP tags), or synthesized from the
   *  simple "every PO is 2026" default? UI uses this to decide whether
   *  to show "No 2027 scope identified" vs "2027 scope not allocated". */
  source: 'sureline-ewps' | 'po-scope-year-default';
  y2026: ScopePanel;
  y2027: ScopePanel;
};

/** The empty 2027 panel every non-Sureline vendor gets today. */
function emptyPanel(): ScopePanel {
  return {
    revised: null,
    incurred: null,
    forecast: null,
    remaining: null,
    variance: null,
  };
}

/**
 * Build a scope breakdown for every vendor in one shot.
 *
 * Reads Sureline's EWP table once up-front and keys the result by
 * vendor slug so consumers can lookup without async in the render
 * loop. Returns a Map rather than attaching to VendorSummary because
 * (a) phase 4 only needs it on the Vendors overview, no reason to pay
 * the Sureline round-trip on every page that loads vendors, and (b) it
 * keeps `lib/vendors.ts` free of a direct dependency on the Sureline
 * sync module.
 */
export async function getVendorScopeBreakdowns(
  vendors: VendorSummary[],
): Promise<Map<string, VendorScopeBreakdown>> {
  // Cheap bail-out: no Sureline vendor -> no async at all.
  const sureline = vendors.find((v) => v.slug === 'sureline');

  const map = new Map<string, VendorScopeBreakdown>();
  for (const v of vendors) {
    if (v.slug === 'sureline') continue; // handled below
    const only2026 = v.total_committed > 0 || v.total_lem > 0;
    map.set(v.slug, {
      source: 'po-scope-year-default',
      y2026: only2026
        ? {
            // When a vendor has a revised_budget on their row (today: only
            // Sureline, but the model allows others later), use it as the
            // 2026 revised figure. Otherwise fall back to the signed PO
            // commitment -- a defensible "revised = what the client
            // signed" for vendors not yet on the baseline/revised model.
            revised: v.total_revised_budget ?? v.total_committed,
            incurred: v.total_lem,
            forecast: v.total_forecast,
            remaining: v.total_forecast - v.total_lem,
            variance:
              (v.total_revised_budget ?? v.total_committed) - v.total_forecast,
          }
        : emptyPanel(),
      y2027: emptyPanel(),
    });
  }

  if (!sureline) return map;

  const ewps = await getSurelineEwpBreakdown().catch(() => []);
  const bucket2026 = { budget: 0, incurred: 0, forecast: 0 };
  const bucket2027 = { budget: 0, incurred: 0, forecast: 0 };
  for (const e of ewps) {
    // Rows funded by another SureLine job carry no budget / cost here.
    if (e.funded_by_job) continue;
    // Merged rows had their budget / cost moved to the survivor.
    if (e.merged_into_ewp_no != null) continue;
    const bucket =
      e.scope_year === 2027
        ? bucket2027
        : e.scope_year === 2026
          ? bucket2026
          : null;
    if (!bucket) continue; // uncoded / general rolls into the vendor totals, not a scope year
    bucket.budget += e.budget_cents / 100;
    bucket.incurred += e.incurred_cents / 100;
    bucket.forecast += e.forecast_cents / 100;
  }

  const y2026: ScopePanel =
    bucket2026.budget + bucket2026.incurred + bucket2026.forecast > 0
      ? {
          revised: bucket2026.budget,
          incurred: bucket2026.incurred,
          forecast: bucket2026.forecast,
          remaining: bucket2026.forecast - bucket2026.incurred,
          variance: bucket2026.budget - bucket2026.forecast,
        }
      : emptyPanel();

  const y2027: ScopePanel =
    bucket2027.budget + bucket2027.incurred + bucket2027.forecast > 0
      ? {
          revised: bucket2027.budget,
          incurred: bucket2027.incurred,
          forecast: bucket2027.forecast,
          remaining: bucket2027.forecast - bucket2027.incurred,
          variance: bucket2027.budget - bucket2027.forecast,
        }
      : emptyPanel();

  map.set('sureline', { source: 'sureline-ewps', y2026, y2027 });
  return map;
}

/* ------------------------------------------------------------------ *
 *  Program-level roll-up for the Dashboard.
 *  ------------------------------------------------------------------ */

export type ProgramScopeTotals = {
  /** Sum across every vendor's 2026 panel (Sureline reads from EWPs;
   *  others from their vendor-level totals attributed to 2026). */
  y2026: ScopePanel;
  /** Sum across every vendor's 2027 panel. Today: just Sureline. */
  y2027: ScopePanel;
  /** How many vendors contribute to each panel. Useful for the Annual
   *  Execution Summary's "N vendors" sub-labels. */
  y2026Count: number;
  y2027Count: number;
};

/** Sum per-vendor scope panels into program-level 2026 and 2027 totals.
 *  Null-safe: a vendor that doesn't report the field for that year just
 *  contributes 0 to that sum. Panel ends null when no vendor contributed
 *  any figure (so the UI can display "No X recorded" vs "$0"). */
export function aggregateProgramScope(
  breakdowns: Map<string, VendorScopeBreakdown>,
): ProgramScopeTotals {
  const add = (
    acc: { revised: number; incurred: number; forecast: number; present: boolean },
    v: number | null,
    field: 'revised' | 'incurred' | 'forecast',
  ) => {
    if (v == null) return;
    acc[field] += v;
    acc.present = true;
  };
  const acc2026 = { revised: 0, incurred: 0, forecast: 0, present: false };
  const acc2027 = { revised: 0, incurred: 0, forecast: 0, present: false };
  let y2026Count = 0;
  let y2027Count = 0;
  for (const b of breakdowns.values()) {
    const panelHas2026 =
      b.y2026.revised != null || b.y2026.incurred != null || b.y2026.forecast != null;
    const panelHas2027 =
      b.y2027.revised != null || b.y2027.incurred != null || b.y2027.forecast != null;
    if (panelHas2026) y2026Count += 1;
    if (panelHas2027) y2027Count += 1;
    add(acc2026, b.y2026.revised, 'revised');
    add(acc2026, b.y2026.incurred, 'incurred');
    add(acc2026, b.y2026.forecast, 'forecast');
    add(acc2027, b.y2027.revised, 'revised');
    add(acc2027, b.y2027.incurred, 'incurred');
    add(acc2027, b.y2027.forecast, 'forecast');
  }
  const build = (a: typeof acc2026): ScopePanel =>
    a.present
      ? {
          revised: a.revised,
          incurred: a.incurred,
          forecast: a.forecast,
          remaining: a.forecast - a.incurred,
          variance: a.revised - a.forecast,
        }
      : {
          revised: null,
          incurred: null,
          forecast: null,
          remaining: null,
          variance: null,
        };
  return {
    y2026: build(acc2026),
    y2027: build(acc2027),
    y2026Count,
    y2027Count,
  };
}
