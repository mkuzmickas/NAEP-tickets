import { PageContainer } from '@/components/ui/PageContainer';
import { PageHeader } from '@/components/ui/Primitives';
import { getForecastPos } from '@/lib/forecast';
import { ForecastTable } from '@/components/forecast/ForecastTable';

export const revalidate = 0;

export default async function ForecastPage() {
  const rows = await getForecastPos();
  return (
    <PageContainer wide>
      <div className="space-y-6">
        <PageHeader
          title="Forecast at Completion"
          subtitle={
            <>
              Per-PO forecast. Enter a <span className="font-medium text-[var(--text)]">% complete</span>; Forecast at Completion is{' '}
              <span className="font-mono text-[var(--text)]">incurred ÷ (% complete)</span>. Filter by{' '}
              <span className="font-medium text-[var(--text)]">2026 Closeout</span> or{' '}
              <span className="font-medium text-[var(--text)]">2027 Execution</span> to isolate the annual commercial position. The sum rolls up to the dashboard and vendor cards; POs without a forecast contribute their committed amount.
            </>
          }
        />
        <ForecastTable rows={rows} />
      </div>
    </PageContainer>
  );
}
