# Incident & Rollback Standard Operating Procedure (SOP)

This document outlines the operational procedures for mitigating incidents, reversing anomalous financial data, and restricting system access during the Phase 50 Controlled Pilot.

## 1. Access Revocation & Suspension
### Suspending a User
1. Navigate to the Admin `Users` dashboard.
2. Locate the user via Email or NPN.
3. Click `Edit User` -> Change Status from `ACTIVE` to `SUSPENDED`.
4. Provide a `disabled_reason` in the modal (e.g., "Compromised Account", "Termination").

### Revoking Active Sessions
*If a user is suspended, their current session might still be active in their browser.*
To force an immediate global logout:
1. Navigate to the user's profile.
2. Click `Revoke Sessions`. This increments their `session_version` in the database, instantly invalidating all issued JWT tokens on their next API request.

### Deactivating an Agency/Organization
1. Navigate to `Agencies`.
2. Select the Organization.
3. Click `Deactivate Organization`. This automatically propagates `is_active = false` to all associated `organization_memberships`.

## 2. Financial & Compensation Controls
### Disabling User Compensation Changes
If unauthorized compensation edits are detected:
1. Navigate to `Admin -> Compensation`.
2. Disable the global "Allow Agency Comp Edits" toggle.

### Disabling Manager Overrides
To halt all multi-level override accruals:
1. Navigate to the specific Agency.
2. Toggle `Manager Comp Overrides` to `DISABLED`.

## 3. Ledger Correction (Immutability Rules)
> [!IMPORTANT]
> The `commission_ledger_entries` table is IMMUTABLE. You cannot `UPDATE` or `DELETE` existing rows.

### Identifying Duplicates
1. Check the `Diagnostics` dashboard or run the Book Intelligence snapshot.
2. Deduplication errors typically manifest as failed jobs in the `job_queue` where `dedupe_key` violates the unique constraint.

### Making a Ledger Correction
To fix an overpaid or invalid commission row:
1. Identify the incorrect Ledger Entry ID.
2. Create a new ledger entry with the exact inverse amount (negative).
3. Set the `transaction_type` to `CHARGEBACK_DEBIT` or `ADJUSTMENT`.
4. Set the `reference_id` to the original Ledger Entry ID to maintain auditability.

## 4. Diagnostics & Recovery
### Pausing Invites
1. Navigate to `System Health`.
2. Toggle `Global Invites` to `PAUSED`.

### Inspecting Failed Queue Items
1. Navigate to `System Health -> Job Queue`.
2. Filter by `status = 'FAILED'`.
3. Check the `error_message` payload.

### Manual Book Intelligence Generation
If the nightly cron fails:
1. Navigate to `Admin -> Analytics -> Snapshots`.
2. Click `Force Generate Snapshot`.

### Neon Snapshot Restoration
If catastrophic data loss occurs:
1. Log in to the Neon Console (console.neon.tech).
2. Select the `metacoastfinancial` project.
3. Navigate to `Branches` or `History`.
4. Select a point-in-time recovery (PITR) snapshot prior to the incident.
5. Create a recovery branch and promote it to production if certified.
