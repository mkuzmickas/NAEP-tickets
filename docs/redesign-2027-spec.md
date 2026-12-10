# NAEP Field Cost Tracker — 2027 Project Controls Redesign

**Status:** approved 2026-12-10, phased implementation in progress.
**Source:** ChatGPT redesign brief (Mike's commission), full text below.

## Scope

Redesign of the existing NAEP Field Cost Tracker for the Aitken Creek
Expansion (Enbridge project 30006386) as it transitions from retrospective
2026 LEM/incurred tracking to forward-looking 2026→2027 commercial
management. Vendors page is the highest-traffic surface and receives
priority. Enhancement of the existing app, not a rebuild.

Implementation order (ChatGPT + Mike agreed):

1. **Phase 1** — audit existing commercial calculations + annual scope
   availability (no code).
2. **Phase 2** — shared commercial summary logic (`lib/commercial.ts`)
   + annual scope presentation components.
3. **Phase 3** — global styling, app shell, component primitives.
4. **Phase 4** — Vendors overview redesign.
5. **Phase 5** — Vendor detail pages redesign.
6. **Phase 6** — Dashboard + expenditure chart redesign.
7. **Phase 7** — Forecast + print layouts.
8. **Phase 8** — regression testing (integrations, reconciliation,
   auth, uploads, commercial totals).

## Key decisions on top of the spec

- **PO scope-year defaulting**: every existing PO = **2026 construction**.
  `scope_year` column on `service_pos` backfills all existing rows to
  2026; 2027 POs land as they are issued. Sureline's EWP-level
  `scope_year` in `sureline_ewp_breakdown` overrides at the EWP level.
- **No UI framework additions** — stay on Tailwind v3 + CSS variables.

---

## 1. Architecture and implementation constraints

Inspect the existing repository and database architecture before
implementing changes.

Retain:

- Next.js 14 App Router.
- TypeScript strict mode.
- Supabase database, authentication and storage.
- Existing Tailwind CSS v3 architecture.
- Existing CSS-variable design tokens.
- Lucide React icons.
- Existing component primitives.
- Existing authentication, integrations, reconciliation and upload workflows.
- Existing print and PDF functionality.
- Existing vendor-specific data ingestion methods.

Do not introduce shadcn, Radix, Material UI or another UI framework.

Review the following components first:

- `app/globals.css`
- `components/ui/Primitives.tsx`
- `components/ui/PageContainer.tsx`
- `components/Sidebar.tsx`
- `components/ProgramBar.tsx`
- `components/vendors/VendorGrid.tsx`
- `VendorDetail`
- `SurelineEwpTable`
- `KpiCards`
- `components/dashboard/CashFlowChart.tsx`
- `ForecastTable`

Reuse existing components where practical. Introduce shared commercial
summary and annual scope components rather than duplicating calculation
or presentation logic.

## 2. Overall visual direction

The portal should look like a polished enterprise capital-project
management application, not a generic SaaS dashboard.

Maintain a light theme with restrained Enbridge branding.

Use the following visual language:

- White content surfaces.
- Subtle cool-grey page background.
- Enbridge navy for structural hierarchy and forward-looking information.
- Enbridge orange for primary actions.
- Neutral grey for historical and closeout information.
- Green, amber and red reserved for meaningful commercial status.
- Strong financial typography with tabular numerals.
- Thin borders and subtle shadows.
- Consistent spacing and alignment.
- Minimal decorative elements.

Suggested design tokens:

```css
--surface: #ffffff;
--surface-2: #f1f4f7;
--page-bg: #f5f7fa;
--border: #dfe4ea;
--text: #18212b;
--text-muted: #647180;

--brand-navy: #1f4e79;
--brand-orange: #d04e00;
--brand-yellow: #ffb81c;

--scope-2026-bg: #f3f4f6;
--scope-2026-text: #59636f;
--scope-2026-border: #d9dfe5;

--scope-2027-bg: #edf3f9;
--scope-2027-text: #1f4e79;
--scope-2027-border: #d2e0ee;

--over: #c83e32;
--over-bg: #fceeed;
--under: #21834d;
--under-bg: #eaf5ee;
--warn: #a66d08;
--warn-bg: #fff5e2;
--info: #2563a8;
--info-bg: #e9f1fb;
```

Ensure all text and status colours meet appropriate accessibility
contrast requirements.

Do not use gradients, oversized rounded cards, excessive pill badges,
decorative illustrations or unnecessary animation.

Use approximately 8px card corner radii and 16–20px internal card padding.

Increase financial readability. Avoid using 10px text for commercially
important information.

## 3. Application shell

Retain the existing sidebar and program bar structure, but improve their
visual hierarchy.

Sidebar:

- Use approximately 210–220px width.
- Improve spacing between navigation groups.
- Use consistent 16px Lucide icons.
- Replace the heavy black active navigation background with a restrained
  navy-tinted background and navy text.
- Use a narrow brand-orange active indicator.
- Retain existing navigation items and permissions.

Program bar:

- Clearly identify Aitken Creek Expansion Project.
- Display project number 30006386.
- Show the latest applicable reporting or synchronization date where
  available.
- Retain user information and sign-out controls.
- Add a subtle project phase indicator: "2026 Closeout / 2027 Execution."

Page container:

- Preserve the existing standard 1400px maximum width for conventional
  pages.
- Introduce a wider container variant for Dashboard, Vendors and Forecast
  pages.
- Allow these pages to expand to approximately 1600px on large desktop
  monitors.
- Reduce excessive unused horizontal space.
- Keep responsive layouts functional.

## 4. Annual scope model

Introduce a consistent annual scope presentation across the application:

- 2026 Construction Closeout.
- 2027 Forward Execution.
- Life of Project.

The life-of-project view must also retain any applicable 2028 or later
scope.

Do not assume that scope year equals the year in which an invoice, LEM,
payment or PO was issued.

For example, a 2026 construction change order issued in January 2027 may
still belong to 2026 construction scope.

Determine whether scope-year attribution already exists at the EWP, PO,
forecast or cost allocation level.

Where it exists, reuse it.

Where it does not exist, identify the minimum safe data-model extension
necessary to support annual scope allocations.

Support:

- POs containing only 2026 scope.
- POs containing only 2027 scope.
- POs spanning both years.
- Scope extending beyond 2027.
- Unallocated or unclassified commercial amounts.
- Forecasts that include future scope not yet committed.

Never allocate the entire value of a multi-year PO to both years.

Do not fabricate annual allocations using arbitrary percentages.

Missing information must display as "Not allocated," "Not forecast" or an
em dash, rather than zero.

Ensure annual scope totals plus unallocated amounts reconcile to
life-of-project totals.

Before changing the database schema, document the proposed changes and
preserve all existing records.

## 5. Vendors page — highest priority

Completely restructure the Vendors overview into a commercial management
workspace.

### Page header

Title: Vendor Cost Control

Subtitle: Commercial commitments, construction closeout and forward
execution readiness.

Retain Print PDF and Add PO actions.

Add a scope selector:

- All Scope
- 2026 Closeout
- 2027 Execution

Default to All Scope, showing the 2026 and 2027 breakdown simultaneously.

Persist the selected view using URL parameters or another appropriate
existing application pattern.

### Commercial summary strip

Add a compact summary row above the vendor grid displaying:

- Total PO commitment.
- Forecast at completion.
- Forecast commitment gap.
- Unapproved LEM exposure.
- Vendors requiring commercial attention.

Display forecast coverage alongside forecast-related totals.

Where forecasts are incomplete, explicitly identify the number of
forecasted POs and any fallback assumptions.

Do not imply that the entire portfolio has a validated forecast when only
a small number of POs have been forecast.

### Filters and sorting

Provide a compact search and filter toolbar.

Support filtering by:

- Vendor name.
- PO number.
- Scope year.
- Commercial attention required.
- Forecast missing.
- Unapproved LEMs.
- Overcommitted.
- Stale reconciliation.
- 2026 closeout outstanding.

Support sorting by:

- Forecast commitment gap.
- Unapproved LEM exposure.
- Total PO commitment.
- Incurred cost.
- Vendor name.
- Last reconciliation date.

Default sorting should prioritize the largest positive forecast
commitment gap.

### Vendor card layout

Replace the existing narrow three-column vendor cards with wider, more
commercially useful cards.

Use two columns at standard desktop widths and three only where
sufficient card width is available.

Maintain one column on narrow screens.

Each card must have four distinct sections.

**Section A — Vendor identity**

Display:

- Vendor initials.
- Vendor display name.
- Legal company name where relevant.
- PO count.
- Data reporting date.
- Last reconciliation date.
- Link to vendor detail.

Keep metadata visually subordinate to commercial information.

**Section B — Life-of-project commercial position**

Display three primary financial metrics:

- PO Commitment.
- Forecast at Completion.
- Forecast Commitment Gap.

Make the forecast commitment gap the primary attention-driving metric.

Use red for positive forecast exposure, neutral for zero and restrained
green for a validated favourable variance.

Where the forecast is incomplete, indicate that clearly.

Include a compact commitment coverage bar representing committed value
divided by FAC.

Label the ratio explicitly. Do not confuse this with physical progress
or incurred-cost burn.

**Section C — Annual scope breakdown**

Create two side-by-side panels within each vendor card.

Left panel:

2026 — CONSTRUCTION CLOSEOUT

Use a neutral grey background.

Display:

- Revised scope budget, where available.
- Incurred cost.
- Forecast final cost.
- Remaining forecast work.
- Outstanding closeout commitment gap.

Right panel:

2027 — FORWARD EXECUTION

Use a subtle navy-tinted background.

Display:

- Forecast scope value.
- Existing PO commitment.
- Pending change orders, where recorded.
- Additional commitment required.
- Residual uncovered scope.

The 2027 panel should have slightly stronger visual emphasis than the
2026 panel.

If a vendor has no confirmed 2027 scope, show "No 2027 scope identified."

If scope attribution is unknown, show "2027 scope not allocated."

These are different conditions and must not be conflated.

**Section D — Commercial attention footer**

Display concise actionable information:

- Unapproved ticket count and value, where applicable.
- Forecast missing or incomplete.
- Outstanding commitment requirement.
- Reconciliation overdue, where applicable.

Preserve existing vendor-specific behaviour. Do not display ticket
counters for vendors whose costs are driven exclusively by cost reports
or program synchronization.

The entire card should retain its existing vendor-detail navigation
behaviour.

### Vendor card styling

Use:

- Consistent card heights within each grid row.
- Aligned financial columns.
- Compact annual panels.
- Clear separators between sections.
- Minimal use of badges.
- No unnecessary sparklines.
- No duplicated financial values unless required for interpretation.

Use abbreviated financial values such as $16.39M or $873.8K on overview
cards, with exact dollar values available in tooltips and detail views.

## 6. Main dashboard redesign

Restructure the Dashboard into four sections.

### Section A — Life-of-project financial position

Display:

- Original PO commitment, if tracked separately.
- Current authorized PO commitment.
- Total incurred cost.
- Forecast at completion.
- Forecast commitment gap.
- Forecast coverage.

The primary dashboard headline should communicate the forecast financial
position through project completion.

Show a commitment coverage bar with committed and forecast-gap portions.

Remove outdated references to the $35M ceiling unless it remains a valid,
separately identified approved control budget.

Do not treat approved project budget, revised scope budget and issued PO
commitment as interchangeable.

### Section B — Annual execution summary

Create two large side-by-side panels.

**2026 — Construction Closeout**

Focus on:

- Revised budget.
- Incurred costs.
- Remaining forecast work.
- Final cost forecast.
- Outstanding closeout change orders.
- Unapproved LEM exposure.
- Remaining PO commitment.

**2027 — Forward Execution**

Focus on:

- Total forecast scope.
- Current commitment coverage.
- Pending change orders.
- Additional commitment required.
- Residual uncovered scope.
- Forecast completeness.

Use the same annual scope components and colour conventions as the
Vendors page.

Display later-year scope separately when applicable.

### Section C — Project expenditure trajectory

Redesign the existing SVG CashFlowChart.

Retain the existing chart implementation approach rather than adding a
charting dependency.

Display:

- Historical incurred-cost curve as a solid green line.
- Validated forecast expenditure as a dashed navy line.
- Current PO commitment as a dashed orange reference line.
- Approved control budget as a separate reference line only if supported
  by the data.
- Current reporting-date marker.
- Subtle background divisions between 2026, 2027 and 2028.

Visually distinguish actual expenditure from forecast expenditure.

Do not generate a forecast curve from FAC alone. Monthly forecast phasing
must come from an actual schedule, forecast allocation or explicitly
identified planning assumption.

If no time-phased forecast exists, show the historical curve and a clear
"Forecast phasing not available" message.

If the underlying data represents incurred costs rather than actual cash
disbursements, rename the chart "Project Expenditure Forecast" or
"Incurred Cost & Forecast" rather than Cash Flow.

Ensure the Y-axis automatically accommodates actuals, commitment and
forecast values.

### Section D — Procurement attention register

Replace the large dashboard upload drop zone with a commercial action
register.

Keep upload functionality accessible through the existing Upload &
Reconcile route and optionally a compact dashboard action.

Create a table with the following columns:

- Vendor.
- PO number.
- Scope year.
- Current commitment.
- Forecast at completion.
- Forecast commitment gap.
- Pending CO value, where recorded.
- Residual commitment requirement.
- Required action.

Prioritize the largest commercial exposures.

Each row must link to the relevant vendor or PO detail.

Suggested action descriptions:

- Review closeout change order.
- Review 2027 commitment requirements.
- Validate forecast.
- Reconcile outstanding LEMs.
- Review PO amendment.

These should be suggested actions derived from data, not fabricated
approval statuses.

## 7. Individual vendor detail pages

Redesign vendor detail pages to use the same commercial hierarchy as the
Vendors overview.

At the top of the page, display:

- Vendor identity.
- Reporting date.
- Last reconciliation date.
- PO count.
- Print Report and Add PO actions.

Below the header, provide a consolidated life-of-project commercial
summary.

Then provide the two annual panels:

- 2026 Construction Closeout.
- 2027 Forward Execution.

Where applicable, display an additional later-year or unallocated scope
summary.

Add a compact commercial attention section before the detailed PO or EWP
breakdown.

Preserve all existing PO detail, ticket drill-down and reconciliation
functionality.

### Sureline-specific detail

Sureline is synchronized from the external Sureline portal and has an
EWP-level budget, actual and forecast breakdown.

Preserve the existing synchronization and source-of-truth behaviour.

Restructure the EWP table into distinct annual sections:

- 2026 Construction Closeout.
- 2027 Forward Execution.
- Later-year or unallocated scope, if applicable.

Provide subtotals for each annual section and a consolidated
life-of-project total.

Where an EWP spans multiple years, use explicit source allocations rather
than duplicating the EWP value.

Recommended table columns:

- EWP.
- Description.
- Revised budget.
- Incurred.
- Remaining forecast work.
- Physical percent complete, where available.
- FAC.
- Variance at completion.

Keep revised budget and PO commitment clearly differentiated.

Improve table styling using:

- Sticky column headers.
- Consistent numeric alignment.
- Subtle alternating row backgrounds.
- Clearly differentiated annual section headers.
- Bold subtotal rows.
- Restrained conditional formatting.
- Exact dollar values.

Do not modify mirrored Sureline data locally in a way that conflicts
with the synchronization process.

### Other vendors

Preserve the three existing vendor data modes:

- Ticket-driven.
- Cost-report-driven.
- Program-sync-driven.

Use the same annual commercial summary components across all three modes
while retaining their different detail-level workflows.

## 8. Commercial calculation integrity

Before implementing the visual changes, audit the existing financial
aggregation logic.

The current screenshots show different LEM-to-date totals on the
Dashboard and Vendors page, despite displaying the same total PO
commitment.

Dashboard LEM-to-date: approximately $37.97M.

Vendors LEM-to-date: approximately $47.24M.

Investigate whether this difference is caused by:

- Different inclusion criteria.
- Different reporting dates.
- Mirrored Sureline costs.
- Cost-report-driven vendors.
- Ticket approval filtering.
- Duplicate aggregation.
- Stale cached data.
- Different definitions of incurred cost.

Do not silently overwrite or reconcile these numbers without
understanding the source.

If the totals intentionally represent different financial measures, label
them accordingly.

Otherwise, establish a single shared commercial aggregation layer used by
Dashboard, Vendors, Vendor Detail and Forecast.

Use consistent definitions:

```text
Forecast Remaining Work =
    FAC - Incurred Cost

Remaining PO Commitment =
    Current PO Commitment - Incurred Cost

Forecast Commitment Variance =
    FAC - Current PO Commitment

Additional Commitment Required =
    MAX(0, FAC - Current PO Commitment)

Residual Uncovered Scope =
    MAX(0, Additional Commitment Required
    - Eligible Pending CO Coverage)
```

Pending CO coverage must be attributable to the same scope and must not
already be included in current authorized commitment.

Preserve signed variances where appropriate.

Flag cases where FAC is less than incurred cost for review.

Distinguish:

- Baseline budget.
- Revised scope budget.
- Authorized PO commitment.
- Pending change orders.
- Incurred cost.
- FAC.
- Unapproved LEM exposure.
- Forecast commitment gap.

Do not automatically classify a forecast commitment gap as an approved or
confirmed change order.

Do not assume unapproved LEM exposure is incremental to FAC.

Where forecast values fall back to PO commitment or another proxy,
identify the fallback and forecast coverage explicitly.

Ensure vendor-level and PO-level exposure can be distinguished. Do not
allow an underrun on one PO to conceal an actionable funding gap on
another PO without identifying that netting.

## 9. Forecast page

Update the Forecast page to match the revised commercial language.

Add the same annual scope selector.

Make the following information readily visible:

- Current commitment.
- Incurred.
- Forecast remaining work.
- FAC.
- Forecast commitment gap.
- Pending CO coverage.
- Residual commitment requirement.
- Forecast source and completeness.

Preserve existing editing functionality.

Provide annual and consolidated subtotals.

## 10. Print and PDF styling

Update existing print functionality to match the redesigned application.

The Vendors overview print report should provide a concise commercial
snapshot suitable for project controls and procurement meetings.

Use:

- White background.
- Compact report header.
- Project number.
- Reporting date.
- Consolidated financial summary.
- Clearly separated 2026 and 2027 columns.
- Exact financial values.
- Thin borders.
- Minimal ink-heavy backgrounds.
- Repeating table headers where appropriate.

Hide sidebar, navigation, search controls and interactive buttons.

Avoid splitting individual vendor cards across printed pages.

Ensure vendor detail reports retain their EWP or PO-level breakdowns and
annual subtotals.

## 11. Implementation sequence

Implement in the following order:

- Phase 1 — Audit existing commercial calculations and annual scope
  availability.
- Phase 2 — Establish shared commercial summary logic and annual scope
  presentation components.
- Phase 3 — Update global styling, application shell and component
  primitives.
- Phase 4 — Redesign Vendors overview.
- Phase 5 — Redesign individual vendor detail pages.
- Phase 6 — Redesign Dashboard and expenditure chart.
- Phase 7 — Update Forecast and print layouts.
- Phase 8 — Test existing integrations, reconciliation, authentication,
  uploads and commercial totals.

## 12. Acceptance criteria

The redesign is successful when a project controls or procurement user
can open the Vendors page and determine within 30 seconds:

- Which vendors require immediate commercial attention.
- Which 2026 commitments still require closeout.
- Which vendors have 2027 execution scope.
- How much 2027 scope is already committed.
- Where additional commitments may be required.
- Which forecasts are missing or incomplete.
- Which vendors have unresolved LEM exposure.

The application must preserve existing functionality, avoid
double-counting annual scope and maintain consistent financial totals
across pages.

Test desktop layouts at 1440px, 1920px and ultrawide resolutions.

Run the existing TypeScript checks, lint checks, tests and production
build.

Provide a summary of:

- Components changed.
- New shared components.
- Commercial calculation corrections.
- Data-model changes, if required.
- Unresolved annual scope attribution.
- Forecast coverage limitations.
- Any remaining assumptions.

Produce before-and-after screenshots of the Dashboard, Vendors overview,
Sureline detail and one ticket-driven vendor detail for design review.

Do not deploy to production or execute destructive database migrations
until the redesigned application has been reviewed.

The final result should feel like a purpose-built Enbridge project
commercial management portal focused on closing 2026 cleanly and
proactively managing 2027 execution.
