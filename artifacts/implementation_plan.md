# Phase 44: User Compensation API Implementation & Authority Certification

This plan outlines the architecture and tasks for building and certifying the user-level compensation API for agency admins to assign manager/agent compensation inside approved agency limits, preserving strict RBAC, auditability, and DB compensation cap enforcement.

## User Review Required

> [!IMPORTANT]
> **Manager Override Implementation Scope**
> The current DB trigger (`validate_comp_rules_strict`) explicitly restricts `created_by_user_id` to `ADMIN`, `OPS`, `ORG_ADMIN`, or `ORG_OWNER`. If we want to implement the Manager override feature (`can_edit_agent_comp`) in Phase 44, we must modify the Postgres DB trigger to allow `ORG_MANAGER` roles to create rules under specific conditions.
> 
> *Do you want me to update the DB trigger and fully build the Manager Override feature in Phase 44, or should I leave it as "Not Implemented" for now (Managers get a hard 403 at the API level)?*

## Proposed Changes

### 1. New API Routes

#### [NEW] `app/api/admin/agencies/[id]/users/[userId]/comp/route.ts`
- **GET**: 
  - Validates `user` belongs to `organizationId`.
  - Enforces RBAC visibility (ADMIN/OPS see all, AGENCY_ADMIN sees org, MANAGER sees downline, AGENT sees self).
  - Fetches and returns `organization_user_comp_rules` ordered by effective dates.
- **POST**:
  - Requires `ADMIN` or `AGENCY_ADMIN` (or `MANAGER` if enabled).
  - Enforces `OPS` / `AGENT` returns 403 and writes `COMP_RULE_MUTATION_DENIED`.
  - Payload validation (numeric > 0, valid dates, no overlapping dates).
  - Queries DB for effective agency cap. If exceeded, returns `422 Cap Exceeded`.
  - Ends current active rule by setting `effective_end_date = NOW()`.
  - Inserts new rule.
  - Logs `COMP_RULE_CREATED` to `audit_logs` capturing before/after states.
  - Handles Postgres trigger exceptions (e.g., overlapping rules, cap exceeded) gracefully and maps them to `422 Unprocessable Entity` instead of `500`.

#### [NEW] `app/api/admin/agencies/[id]/users/[userId]/comp/[ruleId]/route.ts`
- **DELETE**:
  - Implements soft-delete by setting `effective_end_date = NOW()`.
  - Validates RBAC mutations similar to POST.
  - Logs `COMP_RULE_DEACTIVATED` to `audit_logs`.

### 2. Certification Script

#### [NEW] `scripts/generate_phase44_user_comp_authority.ts`
- **Setup**: Creates temporary org, contracts, users (ADMIN, OPS, AGENCY, MANAGER, AGENT), and an initial comp rule for testing.
- **Admin**: Verifies POST (200), DELETE (200), and validates `audit_logs` are written.
- **OPS**: Verifies GET (200), POST (403), DELETE (403), and validates `COMP_RULE_MUTATION_DENIED` log.
- **Agency Admin**: Verifies POST within cap (200), POST exceeding cap (422), POST outside org (403 or 404).
- **Manager**: Verifies GET downline (200), POST (403 - if override unimplemented), POST outside downline (403/404).
- **Agent**: Verifies GET self (200), POST self (403).
- **Input Validation**: Verifies negative payouts, overlapping dates, invalid UUIDs, and missing payloads return 400/422 and not 500.
- **Cleanup**: Restores the database, deactivates temporary organizations and users, and ensures no active test data remains.

## Verification Plan

1. **Automated Tests**
   - Execute `CRON_SECRET=testing npx tsx scripts/generate_phase44_user_comp_authority.ts`.
   - The script will fail hard if any required `audit_logs` (API) or `system_events` (DB Triggers from Phase 43) are missing or if a 500 error occurs.
   
2. **Artifact Generation**
   - Package all results, proof logs (network, console, db_before_after, system_events, audit_logs), and manifest into `phase44_user_comp_authority_proof.zip`.
   - Manifest will declare `PASS`, `PASS WITH NON-BLOCKING ISSUES`, or `FAIL`.
