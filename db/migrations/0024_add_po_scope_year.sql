-- ============================================================
-- 0024: Per-PO scope year attribution
-- ============================================================
-- Nullable scope_year on service_pos. Every PO in the system as
-- of 2026-12-10 is 2026 construction scope, so the backfill
-- sets every existing row to 2026. 2027 POs land as they are
-- issued; the AddPoDialog gets a scope-year picker in phase 4.
--
-- Nullability is deliberate: null means "not allocated" and is
-- a legitimate display state per spec section 4. A hard default
-- of 2026 forever would silently mis-tag future POs; a hard
-- default of 2027 would mis-tag any late 2026 issuance. Making
-- it a pickable field forces the one who creates the PO to
-- decide.
--
-- "PO spanning two years" (an existing 2026 PO getting amended
-- in 2027 to add forward scope) is NOT handled by this column
-- alone -- it would need a sibling row keyed by parent_po_id or
-- a per-year child table. That decision waits until the first
-- real extension lands. Until then, 2027 == new PO only.
--
-- Sureline is the exception now and later: its EWP-level
-- sureline_ewp_breakdown.scope_year is finer-grained than any
-- PO-level tag and remains authoritative for the Sureline
-- annual breakdown.
-- ============================================================

alter table public.service_pos
  add column if not exists scope_year int;

-- Backfill every existing row to 2026 construction scope.
update public.service_pos
   set scope_year = 2026
 where scope_year is null;

create index if not exists service_pos_scope_year_idx
  on public.service_pos(scope_year)
  where scope_year is not null;
