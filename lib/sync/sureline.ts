/**
 * SureLine Portal -> NAEP program sync.
 *
 * Fetches job SL26-101's live cost position from the SureLine portal and
 * maps the response onto the fields NAEP's vendor card reads.
 *
 * Contract: handover/SureLine-Program-Sync-Spec.md (in the SureLine repo).
 * Endpoint: GET https://sureline-portal.vercel.app/api/program/SL26-101
 * Auth:     Authorization: Bearer <PROGRAM_SYNC_SECRET>
 * Units:    every money field in the response is INTEGER CENTS.
 *
 * This module is pure -- no DB access, no logging -- so it can be unit-
 * tested and so the route handler can decide what to do with the result.
 */

export const SURELINE_ENDPOINT =
  'https://sureline-portal.vercel.app/api/program/SL26-101';

/** The NAEP PO row the sync writes to. */
export const SURELINE_PO_NUMBER = 'PUR-6540-2001285';

/** Shape of the SureLine endpoint's successful response (totals only -- we
 *  do not touch the per-EWP array here). Dates are ISO-8601 strings. */
export type SurelineProgramPayload = {
  ok: true;
  job: string;
  poNumber: string;
  revision: string;
  generatedAt: string;
  totals: {
    approvedBudgetCents: number;
    pricedScopeCents: number;
    toGoCents: number;
    incurredCents: number;
    approvedIncurredCents: number;
    awaitingApprovalCents: number;
    uncodedCents: number;
    forecastCents: number;
    varianceAtCompleteCents: number;
  };
};

/** What the route writes into the service_pos row. Dollars, not cents --
 *  the division happens once, here, at the edge. committed_amount is
 *  intentionally NOT touched: it is the Ariba-issued PO ceiling and is
 *  owned by NAEP, not SureLine. */
export type SurelineMapped = {
  /** approved budget in dollars (-> service_pos.revised_budget) */
  revisedBudget: number;
  /** incurred in dollars (-> service_pos.ap_invoiced_amount, LEM override) */
  incurred: number;
  /** forecast at completion in dollars (used to derive percent_complete) */
  forecast: number;
  /** derived so computeFac(incurred, pct) = forecast. Clamped to [0, 100].
   *  Null when incurred is zero (would divide by zero or lose signal). */
  percentComplete: number | null;
  /** passed through so the heartbeat can log which revision was synced */
  revision: string;
  /** passed through so the heartbeat records SureLine's generation time */
  generatedAt: string;
};

/**
 * Fetch the live SureLine program payload. Throws with a descriptive
 * message on any non-200, so the route handler can log the outcome.
 */
export async function fetchSurelineProgram(
  secret: string,
): Promise<SurelineProgramPayload> {
  const res = await fetch(SURELINE_ENDPOINT, {
    method: 'GET',
    headers: { Authorization: `Bearer ${secret}` },
    cache: 'no-store',
  });
  if (!res.ok) {
    let body = '';
    try {
      body = (await res.text()).slice(0, 200);
    } catch {
      /* ignore */
    }
    throw new Error(
      `SureLine endpoint returned HTTP ${res.status}${body ? `: ${body}` : ''}`,
    );
  }
  const json = (await res.json()) as SurelineProgramPayload;
  if (!json || json.ok !== true || !json.totals) {
    throw new Error('SureLine endpoint returned a payload without totals');
  }
  if (json.poNumber !== SURELINE_PO_NUMBER) {
    throw new Error(
      `SureLine endpoint returned poNumber "${json.poNumber}", expected "${SURELINE_PO_NUMBER}"`,
    );
  }
  return json;
}

/**
 * Convert the cents payload into the dollar fields NAEP stores.
 *
 * percent_complete is back-solved so the vendor card's FAC math
 * (lib/forecast.shared.ts: FAC = LEM / (pct/100)) reproduces SureLine's
 * reported forecast. If incurred is zero there is no signal; percent
 * stays null and FAC falls back to LEM, matching an unforecasted PO.
 * If forecast <= incurred the job is forecast at-or-under cost -- pct
 * clamps at 100 so FAC = incurred (honest, if degenerate).
 *
 * IMPORTANT: Use approvedBudgetCents, not pricedScopeCents. The spec
 * explicitly calls this out: pricedScopeCents includes 2027 scope that
 * is priced but NOT yet client-approved, and writing it into a
 * "revised_budget"-shaped column tells the client they authorised
 * $11.8M they have not.
 */
export function mapPayloadToNaep(payload: SurelineProgramPayload): SurelineMapped {
  const t = payload.totals;
  const revisedBudget = t.approvedBudgetCents / 100;
  const incurred = t.incurredCents / 100;
  const forecast = t.forecastCents / 100;

  let percentComplete: number | null;
  if (incurred <= 0) {
    percentComplete = null;
  } else if (forecast <= incurred) {
    percentComplete = 100;
  } else {
    const pct = (incurred / forecast) * 100;
    // percent_complete column is numeric(5,2); round to 2 decimals so the
    // DB write never silently loses precision we think we have.
    percentComplete = Math.round(pct * 100) / 100;
  }

  return {
    revisedBudget,
    incurred,
    forecast,
    percentComplete,
    revision: payload.revision,
    generatedAt: payload.generatedAt,
  };
}
