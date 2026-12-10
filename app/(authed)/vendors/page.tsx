import { unstable_noStore as noStore } from 'next/cache';
import { getAllVendors, findVendor } from '@/lib/vendors';
import { getSurelineEwpBreakdown } from '@/lib/surelineEwp';
import { getSurelineSyncHeartbeat } from '@/lib/surelineSync';
import { getVendorScopeBreakdowns } from '@/lib/vendorScope';
import { isProgramSyncVendor } from '@/lib/vendorFlags';
import { VendorGrid } from '@/components/vendors/VendorGrid';
import { VendorDetail } from '@/components/vendors/VendorDetail';

// Force a fresh fetch on every request. `revalidate = 0` alone was letting
// Next.js's fetch cache hold Supabase responses stale after a direct SQL
// write — `dynamic = 'force-dynamic'` + `noStore()` evict every cache layer
// so DB writes land on the vendor page immediately.
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function VendorsPage({
  searchParams,
}: {
  searchParams: { v?: string; scope?: string };
}) {
  noStore();
  const vendors = await getAllVendors();
  const slug = typeof searchParams.v === 'string' ? searchParams.v : null;
  const selected = slug ? findVendor(vendors, slug) : null;

  if (selected) {
    // Scope breakdown (2026/2027 panels) is built from the full vendors
    // list for consistency with the overview page's numbers. Cheap --
    // reads Sureline's EWP table only when a Sureline vendor is in the
    // input, which is always true in this app.
    const scopes = await getVendorScopeBreakdowns(vendors);
    const scope = scopes.get(selected.slug);

    // Program-sync vendors (Sureline) swap the ticket chip grid for a
    // per-EWP budget table mirrored from the upstream portal, plus the
    // sync heartbeat so the header can show when it was last updated.
    if (isProgramSyncVendor(selected.slug)) {
      const [ewps, heartbeat] = await Promise.all([
        getSurelineEwpBreakdown().catch(() => []),
        getSurelineSyncHeartbeat().catch(() => null),
      ]);
      return (
        <VendorDetail
          vendor={selected}
          scope={scope}
          programSync={{ ewps, heartbeat }}
        />
      );
    }
    return <VendorDetail vendor={selected} scope={scope} />;
  }

  // Overview grid: compute the per-vendor 2026/2027 scope breakdown
  // once server-side. Sureline reads from its EWP mirror; every other
  // vendor gets the "all current POs are 2026" default. VendorGrid
  // consumes the resulting Map.
  const scopes = await getVendorScopeBreakdowns(vendors);
  return <VendorGrid vendors={vendors} scopes={scopes} />;
}
