# Executive Book Intelligence Launch Certification

Phase 41 certifies the successful integration and readiness of the Book Intelligence system for production.

## What Was Built

We have fully deployed the Executive Book Intelligence System:
- **Data Pipeline**: Nightly cron jobs populate certified snapshot tables that calculate canonical retention, chargeback, persistency, concentration, and margin metrics down to the agent level across the entire book of business.
- **Alert Engine**: A deterministic alert generation engine runs after successful snapshot generation and evaluates certified snapshots against configurable threshold and delta rules to surface operational hazards as CRITICAL, WARNING, or INFO alerts.
- **Workspace**: An operational dashboard enables Admin and Ops teams to drill into risk using Saved Views, pin entities to personalized Watchlists, and log shared Decision Notes against alerts or entities.

## Where to Monitor It

1. **Active Operations**
Navigate to `Admin -> Book Intelligence`.
Use Saved Views such as Carrier Risk, Chargeback Risk, Persistency Risk, Producer Quality, System Health, and Watchlist to monitor daily alert volumes and changes in book quality.

2. **System Health**
Navigate to `Admin -> Book Intelligence -> Diagnostics`.
Review the `book_snapshot_runs` history to confirm nightly CRON executions return SUCCESS statuses.

3. **Rule Tuning**
Navigate to `Admin -> Book Intelligence -> Alerts -> Rule Tuning`.
Adjust lookback windows, thresholds, severity, or enabled status if alerts become too noisy or too sensitive. All rule tuning changes are logged in the audit trail.

## How to Use It Daily

- **Morning Review**: Check the Executive Overview Cards. If the System Health card shows STALE or ERROR, review Diagnostics immediately. If healthy, review the Active Alerts counter.
- **Investigate**: Click an alert to open the Drilldown Modal. Use Investigate Metrics to isolate the dashboard to the relevant carrier, agency, manager, producer, or cohort context.
- **Decide & Document**: Use Decision Notes to record conversations, action plans, or follow-up context directly against the alert or entity.
- **Acknowledge / Resolve**: Acknowledge an alert when it has been reviewed. Admin/Ops may dismiss or manually resolve alerts when appropriate. Otherwise, alerts auto-resolve when the underlying condition no longer fires.

## How to Recover If Failures Occur

**If the Cron Job Fails or Dashboard Reads STALE:**
- Click Force Generate Snapshots on the Book Intelligence dashboard.
- Review Diagnostics for the exact failure reason in `book_snapshot_runs`, such as CONCURRENCY_LOCKED or SQL errors.

**If Rules Are Corrupted or Noisy:**
- Disable or tune the offending rule from the Rule Tuning tab.
- Acknowledge, dismiss, or resolve existing noisy alerts according to role permissions.

**If Database Locks Occur:**
- The snapshot engine uses `pg_try_advisory_xact_lock` to prevent concurrent generation collisions.
- If a database connection terminates mid-run, Postgres releases the transaction-level advisory lock automatically.

## Visibility Guarantee
> [!IMPORTANT]
> The system strictly isolates visibility. Agency and Manager roles only see snapshots, alerts, watchlists, and decision-note context within their authorized organization or downline. Producers only see self-scoped data where enabled. Admin/Ops retain global operational visibility.
