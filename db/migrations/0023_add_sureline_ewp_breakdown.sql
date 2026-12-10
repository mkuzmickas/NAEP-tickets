-- ============================================================
-- 0023: SureLine per-EWP breakdown mirror
-- ============================================================
-- Mirror of the `ewps[]` array the SureLine portal returns from
-- GET /api/program/SL26-101. One row per package. The Sureline
-- vendor detail page renders this table in place of the ticket
-- chip grid -- which is no longer informative now that costs are
-- synced from the SureLine portal rather than uploaded as
-- individual tickets.
--
-- The sync route rewrites every row atomically on each run, so
-- this table is always consistent with the last sync. Packages
-- that disappear from the SureLine side (merged, deleted or no
-- longer carrying budget or cost) are dropped from here.
--
-- Units: match the SureLine endpoint's -- integer cents for
-- every money field. Divide by 100 once, at display.
-- ============================================================

create table if not exists public.sureline_ewp_breakdown (
  ewp_no              int primary key,
  label               text not null,
  title               text not null,
  scope_year          int,
  approved            boolean not null default false,
  budget_cents        bigint not null default 0,
  incurred_cents      bigint not null default 0,
  percent_complete    numeric(5,2),
  forecast_cents      bigint not null default 0,
  funded_by_job       text,
  merged_into_ewp_no  int,
  last_synced_at      timestamptz not null default now()
);

create index if not exists sureline_ewp_breakdown_scope_year_idx
  on public.sureline_ewp_breakdown(scope_year);

alter table public.sureline_ewp_breakdown enable row level security;

drop policy if exists auth_read_sureline_ewp_breakdown on public.sureline_ewp_breakdown;
create policy auth_read_sureline_ewp_breakdown
  on public.sureline_ewp_breakdown for select to authenticated using (true);

grant select on public.sureline_ewp_breakdown to authenticated;
