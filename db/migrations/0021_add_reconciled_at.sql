-- ============================================================
-- 0021: Reconciled-with-vendor date on service_pos
-- ============================================================
-- Per-PO date stamp for "we've cross-checked this PO's ticket
-- list against the vendor's authoritative ticket log as of
-- <date>". The vendor-list card and vendor-detail header both
-- show MAX(reconciled_at) across the vendor's POs as a small
-- "Reconciled with vendor as of YYYY-MM-DD" line beneath the
-- vendor name.
--
-- Null = never reconciled; the line is hidden entirely so
-- un-reconciled vendor cards stay visually unchanged. Writes
-- happen as part of a wipe-and-reload script whenever Mike
-- uploads a vendor's golden base ticket log.
-- ============================================================

alter table public.service_pos
  add column if not exists reconciled_at date;

create index if not exists service_pos_reconciled_at_idx
  on public.service_pos(reconciled_at)
  where reconciled_at is not null;
