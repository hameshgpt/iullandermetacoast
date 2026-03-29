# CRM Architectural Invariants

This document outlines the strict architectural laws that govern the V1 CRM. These invariants must NOT be violated by future engineering phases.

## 1. Zero-Destructive Mutations
*   **The Law:** No record that impacts financial truth, historical intelligence, or pacing calculations may be hard-deleted (`DELETE` SQL command).
*   **Enforcement:** We strictly use soft-deletes (`archived = true`, `status = 'DROPPED'`, etc.) or isolated table tracking (e.g., `carrier_import_rows` retaining discarded records).
*   **Why:** Auditing and rollback reliability must be 100%.

## 2. Idempotent Automation Only
*   **The Law:** The workflow automation engine runs passively (JIT, Just-in-Time) upon page load or API fetch, rather than on aggressive active CRON schedules.
*   **Enforcement:** All automation workflows MUST acquire a unique, DB-backed lock within `automation_logs` using a composite key: `UNIQUE (rule_name, linked_entity_type, linked_entity_id, period_key)`.
*   **Why:** Prevents duplicate task creation, infinite page-load spam, and redundant API executions without heavy distributed locking infrastructure.

## 3. Atomic Financial State Mutations
*   **The Law:** Creating or updating a compensation schedule, adjusting an agent's custom override mappings, or ingesting a CSV payload MUST occur within an atomic database transaction.
*   **Enforcement:** Utilizing `sql.query('BEGIN')` / `COMMIT` / `ROLLBACK` for raw executions, or standardizing via a native transaction block wrapper.
*   **Why:** Prevents orphaned rows (e.g., a policy commission calculated correctly but with an un-versioned schedule reference due to network disconnect mid-flight).

## 4. UI Remains Stateless and View-Only For Truth
*   **The Law:** The frontend does not calculate compensation margins, leaderboard ranks, or team performance natively. The UI is exclusively a rendering layer.
*   **Enforcement:** React Server Components (RSC) or API services format deterministic, pre-calculated payload sets from `sys_db`.
*   **Why:** Secures proprietary logic, ensures cross-platform consistency (if a mobile app is built), and mitigates client-side clock tampering for SLAs.

## 5. Explicit Type Casting Over ORM Bloat
*   **The Law:** Native `Postgres` queries with strict `TypeScript` interface boundaries are preferred over heavy external ORMs for the Intelligence and Compensation engines.
*   **Enforcement:** Core pipeline algorithms (Comp Engine, Leaderboard, Pacing, Carrier CSV processing) use raw parameterized SQL wrapped in Vercel `@vercel/postgres` pool mocks.
*   **Why:** Predictable query plans, raw materialized view flexibility, and high-volume batch insert speed (e.g. ingesting 5,000 carrier rows in < 2 seconds).
