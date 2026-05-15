# User Compensation API: Technical Design Document

This document outlines the design for managing user-level compensation overrides within an agency. This API ensures that agent commissions remain correctly constrained by the master agency contract, enforcing hierarchical payout limits and robust auditability.

## 1. Endpoints

### `GET /api/admin/agencies/[id]/users/[userId]/comp`
**Description:** Retrieves the active and historical compensation rules for a specific user.
**Response:** Array of `organization_user_comp_rules` for the user.

### `POST /api/admin/agencies/[id]/users/[userId]/comp`
**Description:** Creates a new compensation rule for the user. If an existing active rule exists, it will be automatically end-dated (effectively superseded) to maintain an immutable history.
**Payload:**
```json
{
  "product_type": "IUL",
  "payout_percent": 85.00,
  "effective_start_date": "2026-05-15"
}
```

### `DELETE /api/admin/agencies/[id]/users/[userId]/comp/[ruleId]`
**Description:** Deactivates/Suspends a future or current compensation rule by setting its `effective_end_date` to `NOW()`. We do not hard-delete comp rules to preserve financial history.

## 2. Role Permissions

- **ADMIN:** Can view and mutate compensation rules across all organizations and users.
- **OPS:** Can view all compensation rules but CANNOT mutate them.
- **AGENCY ADMIN (ORG_OWNER/ORG_ADMIN):** Can view and mutate compensation rules for users *within their own organization*.
- **MANAGER (ORG_MANAGER):** Can view comp rules for downline agents. Can mutate comp rules for downline agents *only if* the `manager_override_enabled` flag is set to true on the manager's membership or org settings.
- **AGENT (ORG_AGENT):** Can only view their own comp rules. Cannot mutate any comp rules.

## 3. Data Model
The underlying table is `organization_user_comp_rules`.
Key columns utilized:
- `id` (UUID)
- `organization_id` (UUID)
- `user_id` (UUID)
- `product_type` (Enum: IUL, TERM, FINAL_EXPENSE, ANNUITY, WHOLE_LIFE)
- `payout_percent` (Numeric)
- `effective_start_date` (Date)
- `effective_end_date` (Date, Nullable)

## 4. Validation Rules
- **Date Overlaps:** A user cannot have multiple active comp rules for the same `product_type` at the same time. The backend must enforce that `effective_start_date` and `effective_end_date` ranges do not overlap.
- **Minimum Payout:** `payout_percent` must be `>= 0`.

## 5. Agency Cap Enforcement (Critical Constraint)
Before persisting a new `payout_percent` for a user, the API must query the `organization_contracts` table to find the effective master agency cap for that specific `product_type`.
- If `user.payout_percent > agency_contract.payout_percent`, the API must reject the request with a `400 Bad Request` or `422 Unprocessable Entity` and explicit message: "User payout cannot exceed the master agency cap of X%".

## 6. Manager Override Flag Behavior
To allow Managers to assign comp to their recruits without requiring the Agency Admin:
- A new settings flag (e.g., `can_edit_agent_comp`) will be evaluated.
- If true, a Manager can POST to their downline agent's comp route.
- The same agency cap enforcement still applies. 
- Manager-level comp edits, if enabled, must be capped by both:
  - the agency master cap
  - the manager’s own effective payout/override authority

## 7. Audit Requirements
All modifications to user compensation must be rigorously audited:
1. **API Layer (`audit_logs`):** 
   - Successful POST/DELETE requests will invoke `writeAuditLog` with `action_type = COMP_RULE_CREATED` or `COMP_RULE_DEACTIVATED`, capturing `actor_user_id`, `actor_role`, `target_user_id`, and `before/after_values`.
   - Denied requests (e.g., Agent attempting POST, or Manager exceeding cap) must invoke `writeAuditLog` with `action_type = COMP_RULE_MUTATION_DENIED` and a `denied_reason`.
2. **Database Layer (`system_events`):** 
   - Phase 43 DB triggers (`trg_audit_comp_rule_changes`) will automatically log state mutations directly to `system_events` for immutable observability.

## 8. Failure Cases
- **401 Unauthorized:** Unauthenticated user.
- **403 Forbidden:** Authenticated user but lacks role permission (e.g., Agent trying to edit, OPS trying to edit, Manager trying to edit without override flag, or Agency Admin trying to edit outside their org).
- **404 Not Found:** The target `userId` does not exist in the specified `organizationId`.
- **422 Unprocessable Entity:** Cap Exceeded, Manager ceiling exceeded, overlapping dates, or negative percentage.

## 9. Test Plan
A future `generate_phase44_user_comp_authority.ts` script should assert:
1. ADMIN sets comp -> 200 OK + `COMP_RULE_CREATED` audit log.
2. OPS tries to set comp -> 403 Forbidden + `COMP_RULE_MUTATION_DENIED` audit log.
3. AGENCY_ADMIN sets comp inside org -> 200 OK.
4. AGENCY_ADMIN sets comp > agency cap -> 422 Cap Exceeded.
5. AGENCY_ADMIN sets comp outside org -> 403 Forbidden.
6. MANAGER sets comp (flag disabled) -> 403 Forbidden.
7. MANAGER sets comp (flag enabled) -> 200 OK.
8. Manager attempts to assign agent comp above manager’s own effective payout -> 422.
9. AGENT sets comp -> 403 Forbidden.
