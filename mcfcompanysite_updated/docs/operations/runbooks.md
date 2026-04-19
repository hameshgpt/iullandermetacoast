# CRM Operational Runbooks

This document outlines standard operating procedures (SOPs) for resolving active operational anomalies within the CRM infrastructure. These are written for Ops & Engineering.

## 1. Needs Review / Compensation Spikes

**Signal:** `/api/admin/health` reports `active_needs_review > 10` (WARNING) or `> 50` (CRITICAL).
**Impact:** Brokerage operations are delayed. Agents are not receiving forecasted commission/override pacing data.

### 1. What to check first
*   Navigate immediately to the **Compensation Queue** (`/admin/compensation?queue=NEEDS_REVIEW`).
*   Assess whether the spike is tied to a *single carrier* or *multiple carriers*.
    *   *If Single Carrier:* The carrier's imported CSV schema or product naming conventions likely changed abruptly.

### 2. Escalation Steps
1.  **Ops Triage:** Ops identifies the mismatched row logic.
2.  **Engineering Escalation:** If the carrier changed internal product names, Engineer handles Carrier -> CRM Product dynamic alignment in `docs/operations/invariants.md`.

### 3. Resolution & Role Owner
*   **Owner:** Ops Lead.
*   **Action:** Click the "Map Unaligned Product" inside the queue for the mismatched string, mapping it to a formal CRM Product (e.g. `IUL`, `TERM`).
*   **Approval:** System automatically removes it from the Queue upon successful calculation. No engineering rollback required here.

---

## 2. Margin Anomalies (Negative Spread / Zero Gross)

**Signal:** `/api/admin/health` reports `zero_gross > 0` or `negative_spread > 0` (CRITICAL).
**Impact:** A deal was imported and calculated where the brokerage is actively un-profitable natively.

### 1. What to check first
*   Navigate to **Revenue Intelligence** -> **Agent Profitability Ledger**.
*   Verify the single anomalous deal inside the `POLICY_COMMISSIONS` ledger filtered by `MARGIN < 0` or Gross `$0`.

### 2. Escalation Steps
1.  **Finance Block:** Do NOT pay out agents. 
2.  **Engineering Review:** Engineering verifies if the `CompSchedule` lookup logic accidentally mapped an `Override Schedule` with a higher rate than the primary `Agency Commission Schedule`.

### 3. Safe Rollback
*   If the system math is wrong: Drop the calculation, pause payout scripts. Re-edit the `compensation_schedules` mappings.
*   If the *database logic* or app was updated improperly leading to negative spread: **Safe Rollback means explicitly reverting Vercel to the last functional commit, NOT deleting the data from Postgres.**

### 4. Resolution Owner
*   **Owner:** Engineering Lead / CEO.

---

## 3. Automation Execution Failure

**Signal:** `/api/admin/health` reports `automation.recent_failures > 5` (WARNING).
**Impact:** System tasks (SLAs) or performance interventions are not reaching assignee workloads natively.

### 1. What to check first
*   Are `automation_logs` growing rapidly? Use SQL: `SELECT * FROM automation_logs WHERE action_taken='FAILED' LIMIT 10;`.
*   Check Vercel Server Logs for specific JS trace throwing the exception.
*   Are `system_tasks` creating missing `assigned_to_user_id` elements preventing routing?

### 2. Resolution & Rollback
*   Automation runs on native JIT (Just-in-Time) Idempotency.
*   **If you stop the system or fix the bug, it is inherently safe.** Resolving the bug and refreshing the page will naturally trigger the exact same automation rule because `automation_logs` will not have recorded a `SUCCESS`/`EXECUTED` state for that Period Key.
*   **Owner:** Engineering.

---

## 4. Notification Failure Outage

**Signal:** `/api/admin/health` reports `notifications.failed_deliveries > 5` (WARNING).
**Impact:** Critical alerts aren't reaching SMS, Email, or Webhooks.

### 1. What to check first
*   Check `notification_deliveries` where `status = 'FAILED'`. Look at the `error_message` payload.
*   *SMTP Error 535?* The Microsoft 365 Exchange credentials rotated or failed.
*   *Rate Limit?* The API provider threshold was reached.

### 2. Immediate Resolution
1.  If Microsoft 365 auth failed, generate a new App Password immediately for the `Mailer` service.
2.  Update `.env` in Vercel.
3.  Deploy. No DB rollback is required.

---

## 5. What "Safe Rollback" Means Structure

For this Platform:
1.  **Vercel Reversion:** A Safe Rollback is a single-click "Revert to earlier deployment" inside Vercel Dashboard.
2.  **No Down Migrations:** We do NOT run `DOWN` or `DROP` migrations during active operational hours to preserve intelligence auditing.
3.  **Log Isolation:** Always leave `FAILED` logs actively within the tables; do not truncate incident histories.
