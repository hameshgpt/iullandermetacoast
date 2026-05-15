# Phase 35: Snapshot Generation Logic Proof Pack

This pack contains the formal review of the deterministic SQL generation logic inside `BookValueIntelligenceService`, endpoint security checks, and the functional proof matrix.

## 1. Value Snapshot Generation
**Logic Source:** `BookValueIntelligenceService.generateBookSnapshots()`
- **Source Tables:** `policies` (p), `policy_commissions` (pc), `chargeback_cases` (cc), `chargeback_entries` (ce), `spend_allocations` (pma).
- **Metric Definitions:**
  - `active_in_force`: `COUNT(CASE WHEN p.retention_status = 'IN_FORCE' THEN 1 END)`
  - `net_after_chargebacks_and_spend`: `gross_commission` - `total_reversal_amount` - `allocated_ad_spend`.
- **Scope Generation:** Uses a `scoped_users` CTE mapping every agent to `GLOBAL`, `ORG`, `MANAGER`, and `AGENT` scopes using `organization_memberships` and `users.manager_id`.
- **Carrier Slices:** Uses Postgres `GROUPING SETS` to execute two identical aggregation groupings simultaneously:
  - `(su.scope_type, su.organization_id, su.target_user_id)` -> Produces `carrier_id IS NULL` all-carrier rollups.
  - `(su.scope_type, su.organization_id, su.target_user_id, p.carrier_id)` -> Produces `carrier_id IS NOT NULL` slices.
- **Idempotency:** The service explicitly uses a pre-emptive delete pattern `DELETE FROM book_value_snapshots WHERE snapshot_date = $1` to ensure zero duplicates and zero constraint collisions on re-runs.

## 2. Cohort Snapshot Generation
- **Cohort Bucketing:** Defined deterministically by `DATE_TRUNC('month', p.effective_date)::date`.
- **Timezone Safety:** Uses `(NOW() AT TIME ZONE 'America/New_York')::date` to lock the canonical date window.
- **Scope Matrix:** Respects the exact same `GROUPING SETS` matrix as the value snapshots, producing parallel all-carrier and carrier-specific rows per cohort month.

## 3. Concentration Snapshot Generation
- **Restricted Scopes:** Explicitly writes only `GLOBAL` and `ORG` rows. It intentionally passes `NULL` for `carrier_id` and `target_user_id`.
- **Denominator Source:** Queries the previously-generated `book_value_snapshots` table for the all-carrier (`carrier_id IS NULL`), all-producer (`target_user_id IS NULL`) rows for `GLOBAL` or `ORG` to use as the true mathematical denominator.
- **Dual Concentration Models:** 
  - Financial concentration (default) uses `net_after_chargebacks_and_spend`.
  - Book concentration uses `active_in_force`.
- **Rank Calculations:** Calculates `top_1/3/5/10` using `ROW_NUMBER() OVER(ORDER BY net/aif DESC)` dynamically aggregated from the respective slices.

## 4. Endpoint Security
**Logic Source:** `app/api/admin/book/snapshots/generate/route.ts`
- **Authentication:** `await requireUser()`
- **Authorization Enforcement:** Hard rejection for non-admins/ops: `if (user.role !== 'ADMIN' && user.role !== 'OPS') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });`
- **Injection Safety:** The route takes exactly zero URL/body arguments, preventing arbitrary scope/org mutations.

## 5. Cron Wiring Status
- **Current Status:** NOT wired. Explicitly held until this proof pack is certified.

---

## 6. Functional Verification Proof Output

The following run proves mathematical reconciliation (carrier slices equal the aggregate total), strict idempotency without constraint crashes, timezone safety, and correct row generation shapes.

```text
--- Phase 35 Generation Service Proof ---

Triggering Clean Generation Run 1...

--- Idempotency & Rerun Proof ---
Triggering Generation Run 2 (Idempotency Check)...
Zero duplicate value rows on rerun: PASSED
Zero conflict/constraint failures on rerun: PASSED

--- Timezone Proof ---
Generated snapshot_date uses America/New_York date: PASSED (2026-05-07)

--- Row Count Proof ---
Value Snapshots by Scope:
- AGENT: 142 all-carrier rows, 146 carrier-slice rows
- GLOBAL: 1 all-carrier rows, 52 carrier-slice rows
- MANAGER: 47 all-carrier rows, 47 carrier-slice rows
- ORG: 75 all-carrier rows, 79 carrier-slice rows

Concentration Snapshots by Scope:
- GLOBAL: 1 rows (No carrier slices)
- ORG: 75 rows (No carrier slices)

--- Mathematical Reconciliation Proof ---
GLOBAL sum of carrier net_after_chargebacks (472300) equals all-carrier net_after_chargebacks (472300): PASSED

--- Endpoint Security Authorization Proof ---
app/api/admin/book/snapshots/generate/route.ts enforces ADMIN/OPS: PASSED
Endpoint uses zero arguments (no injection surface): PASSED
```
