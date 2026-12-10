import { NextResponse } from 'next/server';

import { createAdminClient } from '@/lib/supabase/admin';
import {
  fetchSurelineProgram,
  mapPayloadToNaep,
  SURELINE_PO_NUMBER,
} from '@/lib/sync/sureline';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Pull SL26-101's cost position from the SureLine portal and write it
 * onto the Sureline vendor row (PUR-6540-2001285).
 *
 * Gated by PROGRAM_SYNC_SECRET as a bearer token. The same secret is set
 * on both Vercel projects: SureLine (so its endpoint turns on; returns
 * 503 until set) and NAEP (so this route can send it, and so Vercel's
 * scheduled call can authenticate).
 *
 * Writes service_pos:
 *   revised_budget      = payload.totals.approvedBudgetCents / 100
 *   ap_invoiced_amount  = payload.totals.incurredCents       / 100  (LEM override)
 *   percent_complete    = derived so FAC == payload.totals.forecastCents/100
 *   reconciled_at       = today
 *
 * Does NOT touch committed_amount: that is the Ariba-issued PO ceiling
 * and belongs to NAEP, not SureLine.
 *
 * Writes a heartbeat row on EVERY outcome so a silently-failed sync is
 * always visible. The lesson the SureLine portal learned by losing two
 * days of 6am cron evidence applies here too.
 *
 * Supports both GET (manual trigger from a browser or curl) and POST
 * (how Vercel Cron fires scheduled routes). Same behaviour either way.
 */

async function handle(req: Request): Promise<NextResponse> {
  // Secret used to call the SureLine endpoint. This MUST be set -- without
  // it we cannot authenticate upstream regardless of who called us.
  const upstreamSecret = process.env.PROGRAM_SYNC_SECRET;
  if (!upstreamSecret) {
    return NextResponse.json(
      { ok: false, error: 'PROGRAM_SYNC_SECRET is not set on this project' },
      { status: 503 },
    );
  }

  // Accept EITHER PROGRAM_SYNC_SECRET (used for manual curl triggers) or
  // CRON_SECRET (what Vercel Cron sends on scheduled invocations). Mike
  // can set them to the same value or different values -- either works.
  const cronSecret = process.env.CRON_SECRET;
  const auth = req.headers.get('authorization') ?? '';
  const got = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7) : '';
  const authorized =
    got === upstreamSecret || (cronSecret && got === cronSecret);
  if (!authorized) {
    await writeHeartbeat({ outcome: 'auth_failed', http_status: 401 }).catch(() => {});
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  // From here on, use PROGRAM_SYNC_SECRET when calling SureLine (that is
  // the secret the SureLine endpoint expects; CRON_SECRET is NAEP-only).
  const secret = upstreamSecret;

  try {
    const payload = await fetchSurelineProgram(secret);
    const mapped = mapPayloadToNaep(payload);

    const supabase = createAdminClient();
    const today = new Date().toISOString().slice(0, 10);

    const { error: updateErr } = await supabase
      .from('service_pos')
      .update({
        revised_budget: mapped.revisedBudget,
        ap_invoiced_amount: mapped.incurred,
        percent_complete: mapped.percentComplete,
        reconciled_at: today,
      })
      .eq('po_number', SURELINE_PO_NUMBER);

    if (updateErr) {
      await writeHeartbeat({
        outcome: 'db_write_failed',
        error_message: updateErr.message,
        revision: mapped.revision,
        generated_at: mapped.generatedAt,
      }).catch(() => {});
      return NextResponse.json(
        { ok: false, error: `DB write failed: ${updateErr.message}` },
        { status: 500 },
      );
    }

    await writeHeartbeat({
      outcome: 'ok',
      http_status: 200,
      revision: mapped.revision,
      generated_at: mapped.generatedAt,
      revised_budget: mapped.revisedBudget,
      incurred: mapped.incurred,
      forecast: mapped.forecast,
      percent_complete: mapped.percentComplete,
    }).catch(() => {});

    return NextResponse.json({
      ok: true,
      poNumber: SURELINE_PO_NUMBER,
      revision: mapped.revision,
      generatedAt: mapped.generatedAt,
      wrote: {
        revised_budget: mapped.revisedBudget,
        ap_invoiced_amount: mapped.incurred,
        percent_complete: mapped.percentComplete,
      },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await writeHeartbeat({ outcome: 'fetch_failed', error_message: msg }).catch(() => {});
    return NextResponse.json({ ok: false, error: msg }, { status: 502 });
  }
}

type HeartbeatFields = {
  outcome: string;
  http_status?: number;
  revision?: string;
  generated_at?: string;
  revised_budget?: number;
  incurred?: number;
  forecast?: number;
  percent_complete?: number | null;
  error_message?: string;
};

async function writeHeartbeat(fields: HeartbeatFields): Promise<void> {
  const supabase = createAdminClient();
  await supabase.from('sureline_sync_heartbeat').upsert(
    {
      id: 'latest',
      last_run_at: new Date().toISOString(),
      sync_source: 'naep/api/sync/sureline',
      ...fields,
    },
    { onConflict: 'id' },
  );
}

export async function GET(req: Request): Promise<NextResponse> {
  return handle(req);
}

export async function POST(req: Request): Promise<NextResponse> {
  return handle(req);
}
