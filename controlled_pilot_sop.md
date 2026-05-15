# Controlled Pilot Standard Operating Procedure (SOP)

This document provides the step-by-step checklist and operational guidelines for onboarding the first live users during the Phase 50 Controlled Pilot. 

> [!WARNING]
> Before beginning this process, ensure the Phase 50 Audit Certification has passed and there are zero active test artifacts in the production system.

## 1. Create the Downline Agency
1. Log in to the production system as a Master Admin or OPS user.
2. Navigate to `Admin Dashboard -> Agencies -> Create Agency`.
3. Provide the official legal name of the onboarding agency.
4. Set the `Organization Type` to `DOWNLINE_AGENCY`.
5. Verify the agency appears in the master hierarchy view.

## 2. Set the Agency Master Contract
1. Navigate to the `Agencies -> [Agency Name] -> Contracts` view.
2. Assign the top-level carrier contracts corresponding to the agency's actual master agreements.
3. Certify that the `contract_level` matches the signed paperwork.

## 3. Invite the Agency Administrator
1. Navigate to `Agencies -> [Agency Name] -> Team`.
2. Click `Invite Member`.
3. Enter the Agency Administrator's real email address.
4. Set the Role to `ORG_OWNER` or `ORG_ADMIN`.
5. *Wait for the administrator to accept the invite via email (or provide the direct token link if SES Sandbox restricts external delivery).*

## 4. Configure Compensation Rules
Once the administrator is active:
1. Navigate to their specific User Profile -> Compensation.
2. Define the baseline Agent Commission matrix.
3. If they manage a downline, explicitly toggle **Manager Overrides** to `ENABLED`.
4. Define the Manager Override spread rules.

## 5. Onboarding the First Producer
Instruct the Agency Administrator to:
1. Log in to their Agency Dashboard.
2. Navigate to `Team -> Invite Member`.
3. Invite a live producing Agent.
4. Assign the Agent a standard Compensation Rule.

## 6. Process the First Policy & Statement
1. Wait for the Agent to submit a real policy (or submit an initial test policy under their name if required by compliance).
2. Wait for the nightly CRM synchronization (or manually trigger via the Admin `tasks/workload` interface).
3. Confirm the policy appears in the global ledger.
4. Generate the Agent's statement.
5. Verify the Math: Gross Premium × Commission Rate = Expected Payout.

## 7. System Health Verification
1. Open the Admin `System Health` dashboard.
2. Verify the `Book Intelligence` queue has completed a successful snapshot.
3. Verify the Audit Logs reflect the `INVITE_CREATED`, `CONTRACT_UPDATED`, and `STATEMENT_GENERATED` actions.

## 8. Support & Escalation
- **Tier 1**: Agency Admin handles password resets and basic downline management.
- **Tier 2**: System Ops handles compensation disputes and contract updates.
- **Emergency**: Reference `incident_rollback_sop.md` for pausing overrides or suspending unauthorized access.
