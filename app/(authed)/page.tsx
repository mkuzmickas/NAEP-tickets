import {
  getActivePoSummary,
  computeTotals,
  getCashFlow,
  getForecastRollup,
} from '@/lib/dashboard';
import { getAllVendors } from '@/lib/vendors';
import { getAllPosCommercial, isActivePo } from '@/lib/commercial';
import {
  aggregateProgramScope,
  getVendorScopeBreakdowns,
} from '@/lib/vendorScope';
import { ProgramPositionHeader } from '@/components/dashboard/ProgramPositionHeader';
import { AnnualExecutionPanels } from '@/components/dashboard/AnnualExecutionPanels';
import { CashFlowChart } from '@/components/dashboard/CashFlowChart';
import { ProcurementRegister } from '@/components/dashboard/ProcurementRegister';
import { PageContainer } from '@/components/ui/PageContainer';
import { PageHeader } from '@/components/ui/Primitives';

export const revalidate = 0;

export default async function DashboardPage() {
  const [rows, cashFlow, forecast, vendors, posCommercial] = await Promise.all([
    getActivePoSummary(),
    getCashFlow(),
    getForecastRollup(),
    getAllVendors(),
    getAllPosCommercial(),
  ]);
  const totals = computeTotals(rows);
  const scopes = await getVendorScopeBreakdowns(vendors);
  const programScope = aggregateProgramScope(scopes);
  const activePos = posCommercial.filter(isActivePo);

  return (
    <PageContainer wide>
      <div className="space-y-6">
        <PageHeader
          title="Project Financial Overview"
          subtitle="Aitken Creek Expansion · program-level commercial position, 2026 closeout, 2027 forward execution and procurement attention."
        />

        {/* ---- Section A — Life-of-project financial position ---- */}
        <ProgramPositionHeader totals={totals} forecast={forecast} />

        {/* ---- Section B — Annual execution summary ---- */}
        <AnnualExecutionPanels scope={programScope} />

        {/* ---- Section C — Project expenditure trajectory ---- */}
        <CashFlowChart
          points={cashFlow}
          totalCommitted={totals.totalCommitted}
        />

        {/* ---- Section D — Procurement attention register ---- */}
        <ProcurementRegister pos={activePos} vendors={vendors} />
      </div>
    </PageContainer>
  );
}
