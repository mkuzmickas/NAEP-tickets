-- ============================================================
-- 0022: SureLine Portal sync heartbeat
-- ============================================================
-- Single-row table (id = 'latest') overwritten on every sync
-- attempt. A sync that failed is indistinguishable from a sync
-- that never fired: both leave stale figures on the Sureline
-- vendor card and nothing else behind. This writes on EVERY
-- outcome -- success, auth failure, network error, bad payload --
-- so there is always evidence of the last attempt.
--
-- The vendor-card UI reads this row to show "Synced N minutes ago"
-- underneath Sureline, and Mike can query it directly to debug
-- a stale dashboard.
-- ============================================================

create table if not exists public.sureline_sync_heartbeat (
  id              text primary key default 'latest',
  last_run_at     timestamptz not null default now(),
  outcome         text not null,
  sync_source     text,
  http_status     int,
  revision        text,
  generated_at    timestamptz,
  committed       numeric(14,2),
  revised_budget  numeric(14,2),
  incurred        numeric(14,2),
  forecast        numeric(14,2),
  percent_complete numeric(5,2),
  error_message   text
);

alter table public.sureline_sync_heartbeat enable row level security;

drop policy if exists auth_read_sureline_sync_heartbeat on public.sureline_sync_heartbeat;
create policy auth_read_sureline_sync_heartbeat
  on public.sureline_sync_heartbeat for select to authenticated using (true);

grant select on public.sureline_sync_heartbeat to authenticated;
