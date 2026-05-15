# Phase 44: User Compensation API Tasks

- `[x]` **A. API Route: User Comp Root**
  - `[x]` Create `app/api/admin/agencies/[id]/users/[userId]/comp/route.ts`
  - `[x]` Implement `GET` with RBAC (Admin/Ops see all, Agency sees org, Manager sees downline, Agent sees self).
  - `[x]` Implement `POST` with strict RBAC (Admin, Agency Admin only).
  - `[x]` Implement Cap validation in POST.
  - `[x]` Implement overlapping rule end-dating logic.
  - `[x]` Instrument `writeAuditLog` for `COMP_RULE_CREATED` and `COMP_RULE_MUTATION_DENIED`.

- `[x]` **B. API Route: User Comp Detail**
  - `[x]` Create `app/api/admin/agencies/[id]/users/[userId]/comp/[ruleId]/route.ts`
  - `[x]` Implement `DELETE` with soft-delete (`effective_end_date = NOW()`).
  - `[x]` Implement strict RBAC.
  - `[x]` Instrument `writeAuditLog` for `COMP_RULE_DEACTIVATED` and `COMP_RULE_MUTATION_DENIED`.

- `[x]` **C. Automated Certification Script**
  - `[x]` Create `scripts/generate_phase44_user_comp_authority.ts`.
  - `[x]` Scaffold Phase 44 isolated temp users, contracts, carriers, rules.
  - `[x]` Test Admin successful/denied flows.
  - `[x]` Test OPS denied flows.
  - `[x]` Test Agency Admin success and cap-exceeded flows.
  - `[x]` Test Manager denied flows.
  - `[x]` Test Agent denied flows.
  - `[x]` Assert Input validation (400, 422).
  - `[x]` Assert DB Audit Logs / System Events.
  - `[x]` Execute safe cleanup.

- `[x]` **D. Verification**
  - `[x]` Run build and typecheck.
  - `[x]` Deploy to Vercel (or run script locally first to verify).
  - `[x]` Generate `phase44_user_comp_authority_proof.zip` showing PASS.
