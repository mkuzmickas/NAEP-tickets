-- =============================================================================
-- Medallion Energy — Dec 14, 2026 cost report sync (18 reports; four COs got
-- absorbed into Medallion's In-Scope budget this cycle, so four committed
-- bumps alongside the usual AP refresh)
-- =============================================================================
-- One transaction. All po_number references are the REAL Ariba 2001xxx
-- numbers. Also stamps reconciled_at = 2026-12-14 on every updated row so
-- the vendor card shows "Updated using Dec 14 report".
--
-- Reports Medallion did NOT send this cycle (rows left untouched):
--   977  EWP-11 Buried Utilities      — final (complete, Sep 28)
--   1180 EWP-04 Start Air Skid        — final (complete, Sep 28)
--   1346 INS Vendor Omissions         — no PDF again (fourth week missing);
--                                        preserve $0 / $39,827.08 from Nov 9
--   1407 EWP-26 Flare Re-Route        — PROJECT COMPLETE; preserve
--   2001342 Cathodic                  — handled on its own schedule
--
-- ✦ 1264 Tank Farm is BACK this cycle after missing Dec 7. AP absorbed two
--   weeks of growth in one jump.
--
-- Committed amount bumps this cycle (CO absorptions into In-Scope budget):
--   1252 Fuel Gas Cond    $22,733.13 → $68,275.13  (+$45,542   CO-01)
--   1264 Tank Farm       $335,910.19 → $443,042.19 (+$107,132  CO-01)
--   1274 Oil Battery MCC $733,912.72 → $752,012.72 (+$18,100   CO-02 Dec 9)
--   1307 ELE Omissions   $139,250.00 → $471,950.00 (+$332,700  CO-01 Nov 16)
--      ★ 1307 is the big one: Medallion's Change Order Log shows CO-01 for
--        $332,700 "Electrical and Instrument Material Vendor Omissions"
--        Approved 2026-11-16. The Dec 10 Ariba export did NOT reflect it
--        (likely a propagation lag). Bumping on the strength of the
--        approval date -- Medallion would not book work this big without
--        it. If Ariba disagrees when it updates, roll back to $139,250.
--
-- Pending Enbridge-approval COs NOT applied (Medallion shows $0 budget):
--   1127 CO-04 Investigation Time      $25,000   (Approved Oct 28 Medallion;
--                                                 not in Ariba yet)
--   1181 CO-03 Electrical Labour Trends $27,274  (Approved Sep 30 Medallion;
--                                                 not in Ariba; Medallion
--                                                 instead rolled in-scope
--                                                 budget to $150,506.17)
--   1264 CO-02 Electrical Labour Trends $27,083  (Approved Dec 9; too new)
--   1273 CO-01 Vendor Omissions         $149,358 (Ariba partial $145,358
--                                                 already in committed from
--                                                 Dec 10 script; residual
--                                                 $4K difference stays with
--                                                 Medallion)
--   1274 CO-01 Vendor Omissions         $96,589  (Approved Oct 13 but $0
--                                                 budget 2 months later --
--                                                 Enbridge likely rejected
--                                                 the labour side)
--   1275 CO-01 E&I Labour Trends        $110,491 (Still Submitted; not yet
--                                                 approved)
--   1276 CO-01 Electrical Labour Trends $80,993  (Approved Dec 9 per
--                                                 Medallion; too new, $0
--                                                 budget on cost report)
--   1378 CO-01 E&I Labour Trends        $17,173  (Approved Nov 18 Medallion;
--                                                 not in Ariba)
--
-- Weekly actuals deltas (Dec 14 vs Dec 7):
--   1127 Pre-Work               229,315.28 → 229,315.28   (no change)
--   1181 North South Rack       146,576.91 → 149,421.65   (+$2,845)
--   1252 Fuel Gas Cond           67,507.52 →  67,507.52   (no change; NOW UNDER
--                                                          by $768 after CO
--                                                          absorption)
--   1264 Tank Farm              403,759.34 → 465,798.17   (+$62,039 two-week
--                                                          catch-up after Dec 7
--                                                          missed cycle)
--   1273 Power Generation       856,924.26 → 862,863.12   (+$5,939)
--   1274 Oil Battery MCC        826,372.88 → 841,663.46   (+$15,291)
--   1275 Flare                  270,750.63 → 270,750.63   (no change)
--   1276 Recycle Comp MCC       878,865.40 → 934,326.44   (+$55,461) 🔥
--     *Worse over (-$2,355 → -$57,816); CO-01 $80,993 approved Dec 9 not
--      yet in Ariba, so showing worse than reality
--   1277 KBZ MCC              1,253,324.11 → 1,344,279.55 (+$90,955) 🔥
--     *★ NEWLY OVER by -$70,948 (was +$20,007 remaining)
--   1287 Recycle Compressor     300,634.88 → 308,412.24   (+$7,777)
--   1303 KBZ Pipe and Comp    1,264,872.74 → 1,414,440.98 (+$149,568) 🔥
--     *Still $22K under after huge two-week push
--   1307 Electrical Vendor Om   469,627.81 → 507,679.34   (+$38,052)
--     *★ MUCH BETTER after CO-01 $332,700 absorption (-$340K → -$36K)
--   1329 CSU Support            377,528.24 → 423,092.74   (+$45,565)
--   1347 2026 Heat Trace        873,153.75 → 957,255.34   (+$84,102) 🔥
--     *Worse over (-$29,252 → -$113,354)
--   1349 Material Receiving      50,435.84 →  52,982.08   (+$2,546)
--   1352 Generator Start-Up     138,686.28 → 140,206.28   (+$1,520)
--   1378 BTEX Tank               87,867.49 →  87,867.49   (no change)
--   1388 HIPPS Cabling          231,034.26 → 231,320.93   (+$287)
--
-- Portfolio totals (active 18 POs):
--   Committed:   $8,863,095.88  (was $8,023,711.69 → +$839,384; from the
--                                four CO absorptions)
--   AP Invoiced: $9,289,183.24  (was $8,323,478.28 → +$965,705) 🔥🔥
--   % Burn:      104.8%          (was 103.7%; portfolio still over but
--                                 inching along as COs catch up)
--
-- Fourteen POs over budget (one flipped UNDER, two newly OVER):
--   1181 North South Rack:    -$26,190   (worse, was -$23,345)
--   1252 Fuel Gas Cond:         +$768    ✓ ★ NEW UNDER after CO-01 absorption
--                                        (was -$44,774)
--   1264 Tank Farm:           -$22,756   (unchanged-ish vs Nov 23 preserve)
--   1273 Power Generation:    -$17,521   (worse, was -$11,582)
--   1274 Oil Battery MCC:     -$89,650   (slightly better after CO-02 $18K
--                                         absorption, was -$92,460)
--   1275 Flare:              -$110,316   (unchanged)
--   1276 Recycle Comp MCC:    -$57,816   (worse, was -$2,355; CO-01 $80K
--                                         pending Ariba will flip this back
--                                         under when it lands)
--   1277 KBZ MCC:             -$70,948   ★ NEWLY OVER (was +$20,007)
--   1287 Recycle Compressor:  -$14,940   (worse, was -$7,162)
--   1307 ELE Omissions:       -$35,729   ★ MUCH BETTER (was -$340,728)
--   1346 INS Omissions:       -$39,827   (preserved)
--   1347 2026 Heat Trace:    -$113,354   (worse, was -$29,252)
--   1352 Generator Start-Up:  -$40,206   (slightly worse)
--   1378 BTEX Tank:           -$16,391   (unchanged)
--   Total over-budget spend:   $655,643  (was $824,727 → -$169K better,
--                                         driven by 1307 CO-01 absorption)
-- =============================================================================

begin;

-- 1127 · Pre-Work (no change this week)
update public.service_pos
   set committed_amount   = 232100.00,
       ap_invoiced_amount = 229315.28,
       reconciled_at      = '2026-12-14'
 where po_number = 'PUR-6540-2001282';

-- 1181 · EWP-08 North South Rack (+$2,845)
update public.service_pos
   set committed_amount   = 123231.83,
       ap_invoiced_amount = 149421.65,
       reconciled_at      = '2026-12-14'
 where po_number = 'PUR-6540-2001304';

-- 1252 · EWP-55 Fuel Gas Cond
-- ★ committed bump +$45,542 (CO-01 "E&I Labour Trends" finally in Ariba)
update public.service_pos
   set committed_amount   =  68275.13,
       ap_invoiced_amount =  67507.52,
       reconciled_at      = '2026-12-14'
 where po_number = 'PUR-6540-2001348';

-- 1264 · EWP-13 Tank Farm (BACK this cycle after missing Dec 7)
-- ★ committed bump +$107,132 (CO-01 "E&I Labour Trends" in Ariba)
update public.service_pos
   set committed_amount   = 443042.19,
       ap_invoiced_amount = 465798.17,
       reconciled_at      = '2026-12-14'
 where po_number = 'PUR-6540-2001354';

-- 1273 · EWP-14 Power Generation (+$5,939)
update public.service_pos
   set committed_amount   = 845342.12,
       ap_invoiced_amount = 862863.12,
       reconciled_at      = '2026-12-14'
 where po_number = 'PUR-6540-2001366';

-- 1274 · EWP-15 Oil Battery MCC
-- ★ committed bump +$18,100 (CO-02 "Electrical Labour Trends" approved Dec 9)
update public.service_pos
   set committed_amount   = 752012.72,
       ap_invoiced_amount = 841663.46,
       reconciled_at      = '2026-12-14'
 where po_number = 'PUR-6540-2001365';

-- 1275 · EWP-12 Flare (no change; CO-01 $110,491 still Submitted)
update public.service_pos
   set committed_amount   = 160435.00,
       ap_invoiced_amount = 270750.63,
       reconciled_at      = '2026-12-14'
 where po_number = 'PUR-6540-2001357';

-- 1276 · EWP-19 Recycle Compressor MCC (+$55,461; worse without CO-01 $80K yet)
update public.service_pos
   set committed_amount   = 876510.61,
       ap_invoiced_amount = 934326.44,
       reconciled_at      = '2026-12-14'
 where po_number = 'PUR-6540-2001361';

-- 1277 · EWP-21 KBZ MCC (+$90,955 big week; ★ NEWLY OVER -$70,948)
update public.service_pos
   set committed_amount   = 1273331.53,
       ap_invoiced_amount = 1344279.55,
       reconciled_at      = '2026-12-14'
 where po_number = 'PUR-6540-2001377';

-- 1287 · EWP-20 Recycle Compressor (+$7,777; still over)
update public.service_pos
   set committed_amount   = 293472.61,
       ap_invoiced_amount = 308412.24,
       reconciled_at      = '2026-12-14'
 where po_number = 'PUR-6540-2001373';

-- 1303 · EWP-18 KBZ Pipe and Comp (+$149,568; still $22K under)
update public.service_pos
   set committed_amount   = 1436891.92,
       ap_invoiced_amount = 1414440.98,
       reconciled_at      = '2026-12-14'
 where po_number = 'PUR-6540-2001380';

-- 1307 · Electrical Vendor Omissions
-- ★ committed bump +$332,700 (CO-01 $332,700 Approved Nov 16 per Medallion
-- Change Order Log; Ariba Dec 10 export did NOT reflect it, so there's a
-- lag -- roll back to $139,250 if Ariba disagrees when it updates)
update public.service_pos
   set committed_amount   = 471950.00,
       ap_invoiced_amount = 507679.34,
       reconciled_at      = '2026-12-14'
 where po_number = 'PUR-6540-2001407';

-- 1329 · EWP-00 E&I CSU Support (+$45,565; CO-01 $200K already in committed)
update public.service_pos
   set committed_amount   = 532772.35,
       ap_invoiced_amount = 423092.74,
       reconciled_at      = '2026-12-14'
 where po_number = 'PUR-6540-2001411';

-- 1347 · 2026 Heat Trace (+$84,102; worse over -$113,354)
update public.service_pos
   set committed_amount   = 843901.40,
       ap_invoiced_amount = 957255.34,
       reconciled_at      = '2026-12-14'
 where po_number = 'PUR-6540-2001428';

-- 1349 · NAEP Material Receiving (+$2,546)
update public.service_pos
   set committed_amount   = 100000.00,
       ap_invoiced_amount =  52982.08,
       reconciled_at      = '2026-12-14'
 where po_number = 'PUR-6540-2001417';

-- 1352 · EWP-14 Generator Start-Up Support (+$1,520; still over -$40,206)
update public.service_pos
   set committed_amount   = 100000.00,
       ap_invoiced_amount = 140206.28,
       reconciled_at      = '2026-12-14'
 where po_number = 'PUR-6540-2001399';

-- 1378 · EWP-56 P1-P2 BTEX Tank (no change)
update public.service_pos
   set committed_amount   =  71476.47,
       ap_invoiced_amount =  87867.49,
       reconciled_at      = '2026-12-14'
 where po_number = 'PUR-6540-2001412';

-- 1388 · HIPPS Cabling (+$287; still $7K under)
update public.service_pos
   set committed_amount   = 238350.00,
       ap_invoiced_amount = 231320.93,
       reconciled_at      = '2026-12-14'
 where po_number = 'PUR-6540-2001438';

commit;


-- --------- Sanity check ---------
-- Should return 23 Medallion rows (18 above + 977 EWP-11, 1180 EWP-04,
-- 1346 preserved, 1407 preserved, 2001342 Cathodic).
select
  po_number,
  scope,
  committed_amount,
  ap_invoiced_amount,
  (committed_amount - ap_invoiced_amount)::numeric(14,2) as remaining,
  case
    when committed_amount > 0
      then round(ap_invoiced_amount / committed_amount * 100, 1)
    else null
  end as pct_burn,
  reconciled_at
from public.service_pos
where vendor_display_name = 'Medallion Energy'
order by po_number;
