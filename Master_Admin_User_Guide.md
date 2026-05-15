# Meta Coast Financial: Master Admin Operator Guide

Welcome to the Master Admin control center. As the Master Admin (`admin@metacoastinsurance.com`), you possess full administrative visibility and system-level administrative control over the platform. You operate from the **Master Agency** root node, granting you the highest permission level over all downline agencies, users, and financial settings.

This guide details your specific capabilities, what each screen shows, and how to execute critical administrative workflows.

---

## 1. Global Navigation & Architecture

Your interface is strictly separated from the standard agent or agency owner views. The left-hand sidebar contains your primary navigation routes:

- **Dashboard**: High-level platform vitals and operational metrics.
- **User Management**: The global roster of every user in the system.
- **Agency Management**: The tenant control center where you create and manage distinct sub-agencies.
- **Operations (Ops)**: System-level health, SLA checks, and technical logs.

> [!IMPORTANT]
> Because you are the Master Admin, you **do not** write business yourself. You cannot submit deals or view standard agent pipelines. Your role is strictly governance, provisioning, and platform administration.

---

## 2. First Agency Setup Workflow

To properly onboard a brand new agency to the platform, follow these exact steps:

1. Log in as `admin@metacoastinsurance.com`.
2. Go to **Agency Management**.
3. Click **Create Agency**.
4. Enter the **Agency Name** / Legal Name.
5. Select **DOWNLINE_AGENCY**.
6. **Submit** the form.
7. Confirm the automatic redirect to the newly created agency's detail page.
8. Open the **Contracts** tab.
9. Add the initial carrier contract cap.
10. Open the **Team** tab.
11. Click to **Invite/Create Agency Owner**.
12. Confirm the invite delivery.
13. Confirm the new agency owner is able to log in successfully.

---

## 3. Agency Contract Setup

The Contracts tab controls the absolute maximum compensation an agency can receive.

- **Carrier**: The specific insurance carrier (e.g., TrueStage).
- **Product Category**: The specific product line (e.g., Final Expense).
- **Top Contract Percent**: The maximum cap the agency is authorized to receive.
- **Effective Date**: When the contract terms become active.

### Why the Contract Cap Matters
The contract cap is the strict ceiling for the agency. If an Agency Owner attempts to set an agent's compensation or a manager's override such that their combined total exceeds this cap, the system will block the update.

### How Agency Spread is Calculated
The system automatically calculates the remaining margin (Agency Spread) based on the cap minus the downstream payouts. 

**Example Scenario:**
- Agency cap = 120%
- Agent comp = 70%
- Manager comp = 90% (This means the manager override is 20%)
- Premium = 1,000
- Advance = 9 months

**Calculation Breakdown:**
- **Gross** = $1,000 × 1.20 = $1,200.00
- **Agent Payout** = $1,000 × 0.70 × (9/12) = $525.00
- **Manager Override** = $1,000 × (0.90 - 0.70) × (9/12) = $150.00
- **Agency Spread** = $1,200.00 - $525.00 - $150.00 = $525.00

---

## 4. Agency Owner Responsibilities

Once you have provisioned the agency and set their cap, the Agency Owner is responsible for their own tenant.

**The Agency Owner CAN:**
- Invite and create managers.
- Invite and create agents.
- Assign agents under specific managers.
- Set user compensation levels **inside** the approved agency cap.
- View only their own agency's users, clients, and policies.

**The Agency Owner CANNOT:**
- Modify the master agency contract or their own top-level cap.
- See data, users, or policies belonging to other agencies.

---

## 5. Manager Override Rules

Managers within an agency can be granted the authority to manage their own downlines.

- **Enablement**: The manager override feature must be explicitly enabled for the user.
- **Permissions**: The manager must have the `can_edit_agent_comp` permission to adjust downline rates.
- **Scope**: The manager can only edit compensation for agents directly in their downline.
- **Ceilings**: 
  - A manager cannot set an agent's compensation higher than their own manager cap.
  - A manager's combined overrides cannot exceed the overall Agency Cap.

---

## 6. Statements and Ledger

The financial engine operates on a strict, immutable ledger system.

- **Statement Generation**: Statements are generated automatically based on job queue processing and finalized policy placements.
- **Ledger Entries**: Every financial movement is recorded as a discreet ledger entry.
- **Metrics Tracked**:
  - Commission Earned
  - Agent Payout
  - Manager Override
  - Agency Spread
  - Chargeback Debit
  - Recovery Credit
- **Immutability**: The ledger is immutable. Database triggers prevent the modification or deletion of existing ledger rows.
- **Corrections**: If a financial correction is needed, you must issue a new Adjustment or Reversal entry. You **cannot** edit old ledger rows.

---

## 7. Invite Delivery / SES

User invitations rely on the platform's production email service (AWS SES).

- **Delivery Mechanism**: Invite emails are sent through the production SES delivery pipeline.
- **Verification**: You can verify invite delivery via the System Events log or by checking the Job Queue status.
- **Troubleshooting**: If an invite is not received:
  1. Check the Job Queue status to ensure the email job did not fail.
  2. Confirm the user's email address is spelled correctly.
  3. Instruct the user to check their Spam/Junk folder.
- **Resending**: Use the Resend action in the User Management or Team tab to dispatch a new invite link.

---

## 8. User Suspension / Security Lockout

The **User Management** screen allows you to instantly secure the platform.

- **Suspend User**: Toggle a user's status to "Suspended" to immediately block access.
- **Session Invalidation**: Suspending a user invalidates their current session on the next request.
- **Visibility**: Disabled/suspended users are hidden by default in the UI to keep rosters clean.
- **Finding Suspended Users**: Use the "All" or "Inactive" filter on the User Management screen to find them.
- **Reactivation**: You can reactivate a suspended user at any time by toggling their status back to "Active".

---

## 9. Agency Deactivation

If an entire agency needs to be offboarded:

- **What it does**: Deactivating an agency instantly disables the tenant workspace.
- **Effect on Users**: All users (owners, managers, agents) under that agency are locked out of the platform.
- **Effect on Visibility**: The agency is hidden from default active views but remains queryable for historical records.
- **Data Retention**: All historical audit logs, policies, and ledger entries remain intact and immutable for compliance purposes.
- **When to use**: Use this only for complete offboarding or termination of a business relationship.

---

## 10. DO NOT DO 🚨

To maintain platform integrity, adhere strictly to these operational boundaries:

- **DO NOT** create agents from the global User Management screen unless you are intentionally provisioning a platform-level identity (e.g., an Ops user). Agents should be created from within their respective Agency Team tab.
- **DO NOT** set agency contract caps without a signed, executed agreement on file.
- **DO NOT** attempt to bypass or exceed approved compensation caps.
- **DO NOT** attempt to delete or alter ledger rows directly in the database.
- **DO NOT** use fake users or dummy data in the production environment.
- **DO NOT** share invite links publicly or via insecure channels.
- **DO NOT** use direct DB edits for normal operations. Always use the UI or API.

---

## 11. Interface Reference

*Note: The following are references to UI views you will interact with.*

- **Agency Management Empty State**: `[See: post_proof_agencies_empty_final.png]`
- **Create Agency Form**: `[See: create_agency_form.png]`
- **Agency Contracts Tab**: `[See: agency_contract_tab.png]`
- **Agency Team Tab**: `[See: agency_team_tab.png]`
- **User Management Active Filter**: `[See: post_reset_user_management_admin_only.png]`

---

## 12. Quick-Start Checklist

Use this checklist whenever provisioning a new agency on the platform.

### Master Admin First Agency Checklist:
- `[ ]` Create agency
- `[ ]` Set agency contract
- `[ ]` Invite agency owner
- `[ ]` Confirm agency owner login
- `[ ]` Agency owner creates manager
- `[ ]` Agency owner creates agent
- `[ ]` Set manager comp
- `[ ]` Set agent comp
- `[ ]` Confirm comp rules
- `[ ]` Confirm first policy/statement readiness
- `[ ]` Confirm audit logs
