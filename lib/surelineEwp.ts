import { createClient } from '@/lib/supabase/server';

/**
 * Per-EWP breakdown of Sureline's cost position, mirrored from the
 * SureLine portal by /api/sync/sureline. Read on the Sureline vendor
 * detail page to replace the ticket chip grid.
 *
 * Shape matches the Postgres row in sureline_ewp_breakdown -- cents
 * in, cents out; the UI divides by 100 at the display edge.
 */

export type SurelineEwpBreakdown = {
  ewp_no: number;
  label: string;
  title: string;
  scope_year: number | null;
  approved: boolean;
  budget_cents: number;
  incurred_cents: number;
  percent_complete: number | null;
  forecast_cents: number;
  funded_by_job: string | null;
  merged_into_ewp_no: number | null;
};

type RawRow = {
  ewp_no: number;
  label: string;
  title: string;
  scope_year: number | null;
  approved: boolean;
  budget_cents: string | number;
  incurred_cents: string | number;
  percent_complete: string | number | null;
  forecast_cents: string | number;
  funded_by_job: string | null;
  merged_into_ewp_no: number | null;
};

function n(v: string | number | null | undefined): number {
  if (v === null || v === undefined || v === '') return 0;
  return typeof v === 'number' ? v : Number(v);
}

function nn(v: string | number | null | undefined): number | null {
  if (v === null || v === undefined || v === '') return null;
  const x = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(x) ? x : null;
}

/** Read every row, ordered the way the SureLine Budget page lists them:
 *  by scope_year ascending (nulls last), then ewp_no ascending. */
export async function getSurelineEwpBreakdown(): Promise<SurelineEwpBreakdown[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('sureline_ewp_breakdown')
    .select(
      'ewp_no, label, title, scope_year, approved, budget_cents, incurred_cents, percent_complete, forecast_cents, funded_by_job, merged_into_ewp_no',
    )
    .order('scope_year', { ascending: true, nullsFirst: false })
    .order('ewp_no', { ascending: true });
  if (error) throw error;
  return ((data ?? []) as RawRow[]).map((r) => ({
    ewp_no: r.ewp_no,
    label: r.label,
    title: r.title,
    scope_year: r.scope_year,
    approved: r.approved,
    budget_cents: n(r.budget_cents),
    incurred_cents: n(r.incurred_cents),
    percent_complete: nn(r.percent_complete),
    forecast_cents: n(r.forecast_cents),
    funded_by_job: r.funded_by_job,
    merged_into_ewp_no: r.merged_into_ewp_no,
  }));
}
