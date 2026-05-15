# Phase 34: Book Intelligence Schema & Constraint Proof Pack

This pack contains the locked schema for Phase 34, demonstrating the deliberate strictness applied to hierarchical RBAC scoping, partial unique index handling for optional `carrier_id` slices, and system constraint integrity.

## 1. Locked Schema Definitions

### Value Snapshots
Tracks point-in-time canonical book economics across all scopes.

```sql
CREATE TABLE IF NOT EXISTS public.book_value_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    snapshot_date DATE NOT NULL,
    scope_type TEXT NOT NULL CHECK (scope_type IN ('GLOBAL','ORG','MANAGER','AGENT')),
    organization_id UUID NULL REFERENCES public.organizations(id),
    target_user_id UUID NULL REFERENCES public.users(id),
    carrier_id UUID NULL REFERENCES public.carriers(id),
    
    -- Strict Scope Shape Enforcement
    CHECK (
        (scope_type = 'GLOBAL' AND organization_id IS NULL AND target_user_id IS NULL) OR
        (scope_type = 'ORG' AND organization_id IS NOT NULL AND target_user_id IS NULL) OR
        (scope_type = 'MANAGER' AND organization_id IS NOT NULL AND target_user_id IS NOT NULL) OR
        (scope_type = 'AGENT' AND organization_id IS NOT NULL AND target_user_id IS NOT NULL)
    ),
    
    -- Core book metrics
    issued_policies INTEGER NOT NULL DEFAULT 0,
    placed_policies INTEGER NOT NULL DEFAULT 0,
    active_in_force INTEGER NOT NULL DEFAULT 0,
    -- ... [other metrics]
    net_after_chargebacks_and_spend NUMERIC(12,2) NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Partial Unique Indexes for book_value_snapshots
CREATE UNIQUE INDEX IF NOT EXISTS uq_book_val_global 
ON public.book_value_snapshots (snapshot_date) 
WHERE scope_type = 'GLOBAL' AND carrier_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_book_val_global_carrier 
ON public.book_value_snapshots (snapshot_date, carrier_id) 
WHERE scope_type = 'GLOBAL' AND carrier_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_book_val_org 
ON public.book_value_snapshots (snapshot_date, organization_id) 
WHERE scope_type = 'ORG' AND carrier_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_book_val_org_carrier 
ON public.book_value_snapshots (snapshot_date, organization_id, carrier_id) 
WHERE scope_type = 'ORG' AND carrier_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_book_val_manager 
ON public.book_value_snapshots (snapshot_date, organization_id, target_user_id) 
WHERE scope_type = 'MANAGER' AND carrier_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_book_val_manager_carrier 
ON public.book_value_snapshots (snapshot_date, organization_id, target_user_id, carrier_id) 
WHERE scope_type = 'MANAGER' AND carrier_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_book_val_agent 
ON public.book_value_snapshots (snapshot_date, organization_id, target_user_id) 
WHERE scope_type = 'AGENT' AND carrier_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_book_val_agent_carrier 
ON public.book_value_snapshots (snapshot_date, organization_id, target_user_id, carrier_id) 
WHERE scope_type = 'AGENT' AND carrier_id IS NOT NULL;
```

### Cohort Snapshots
Tracks longitudinal survivorship and decay structured by issue-month.

```sql
CREATE TABLE IF NOT EXISTS public.book_cohort_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cohort_month DATE NOT NULL,
    snapshot_date DATE NOT NULL,
    scope_type TEXT NOT NULL CHECK (scope_type IN ('GLOBAL','ORG','MANAGER','AGENT')),
    organization_id UUID NULL REFERENCES public.organizations(id),
    target_user_id UUID NULL REFERENCES public.users(id),
    carrier_id UUID NULL REFERENCES public.carriers(id),
    
    -- Strict Scope Shape Enforcement
    CHECK (
        (scope_type = 'GLOBAL' AND organization_id IS NULL AND target_user_id IS NULL) OR
        (scope_type = 'ORG' AND organization_id IS NOT NULL AND target_user_id IS NULL) OR
        (scope_type = 'MANAGER' AND organization_id IS NOT NULL AND target_user_id IS NOT NULL) OR
        (scope_type = 'AGENT' AND organization_id IS NOT NULL AND target_user_id IS NOT NULL)
    ),
    
    -- ... [metrics]
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Partial Unique Indexes for book_cohort_snapshots
CREATE UNIQUE INDEX IF NOT EXISTS uq_book_cohort_global 
ON public.book_cohort_snapshots (snapshot_date, cohort_month) 
WHERE scope_type = 'GLOBAL' AND carrier_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_book_cohort_global_carrier 
ON public.book_cohort_snapshots (snapshot_date, cohort_month, carrier_id) 
WHERE scope_type = 'GLOBAL' AND carrier_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_book_cohort_org 
ON public.book_cohort_snapshots (snapshot_date, cohort_month, organization_id) 
WHERE scope_type = 'ORG' AND carrier_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_book_cohort_org_carrier 
ON public.book_cohort_snapshots (snapshot_date, cohort_month, organization_id, carrier_id) 
WHERE scope_type = 'ORG' AND carrier_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_book_cohort_manager 
ON public.book_cohort_snapshots (snapshot_date, cohort_month, organization_id, target_user_id) 
WHERE scope_type = 'MANAGER' AND carrier_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_book_cohort_manager_carrier 
ON public.book_cohort_snapshots (snapshot_date, cohort_month, organization_id, target_user_id, carrier_id) 
WHERE scope_type = 'MANAGER' AND carrier_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_book_cohort_agent 
ON public.book_cohort_snapshots (snapshot_date, cohort_month, organization_id, target_user_id) 
WHERE scope_type = 'AGENT' AND carrier_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_book_cohort_agent_carrier 
ON public.book_cohort_snapshots (snapshot_date, cohort_month, organization_id, target_user_id, carrier_id) 
WHERE scope_type = 'AGENT' AND carrier_id IS NOT NULL;
```

### Concentration Snapshots
Measures aggregate systemic risk (top 1/3/5 concentrations) at the executive level. Intentionally excludes `MANAGER` and `AGENT` scopes, and intentionally excludes `carrier_id` slices.

```sql
CREATE TABLE IF NOT EXISTS public.book_concentration_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    snapshot_date DATE NOT NULL,
    scope_type TEXT NOT NULL CHECK (scope_type IN ('GLOBAL','ORG')),
    organization_id UUID NULL REFERENCES public.organizations(id),
    
    -- Strict Scope Shape Enforcement
    CHECK (
        (scope_type = 'GLOBAL' AND organization_id IS NULL) OR
        (scope_type = 'ORG' AND organization_id IS NOT NULL)
    ),
    
    -- Financial metrics (based on net_after_chargebacks_and_spend)
    top_1_carrier_share NUMERIC(12,6) NOT NULL DEFAULT 0,
    -- ... [other metrics]
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Partial Unique Indexes for book_concentration_snapshots
CREATE UNIQUE INDEX IF NOT EXISTS uq_book_conc_global 
ON public.book_concentration_snapshots (snapshot_date) 
WHERE scope_type = 'GLOBAL';

CREATE UNIQUE INDEX IF NOT EXISTS uq_book_conc_org 
ON public.book_concentration_snapshots (snapshot_date, organization_id) 
WHERE scope_type = 'ORG';
```

---

## 2. Constraint Matrix Proof Output

The following proves the partial unique indexes correctly prevent duplicate allocations for both `carrier_id IS NULL` and `carrier_id IS NOT NULL` combinations across all appropriate scopes.

> [!IMPORTANT]
> A passed test here means the database threw a `23505 Unique Violation` when attempting to insert an identical second row, successfully defending canonical data integrity.

```text
--- Phase 34 Full Constraint Matrix Proof ---

Testing Constraints on book_value_snapshots...
GLOBAL all-carrier: First insert succeeded.
GLOBAL all-carrier: PASSED (Caught unique violation: uq_book_val_global)
GLOBAL carrier-specific: First insert succeeded.
GLOBAL carrier-specific: PASSED (Caught unique violation: uq_book_val_global_carrier)
ORG all-carrier: First insert succeeded.
ORG all-carrier: PASSED (Caught unique violation: uq_book_val_org)
ORG carrier-specific: First insert succeeded.
ORG carrier-specific: PASSED (Caught unique violation: uq_book_val_org_carrier)
MANAGER all-carrier: First insert succeeded.
MANAGER all-carrier: PASSED (Caught unique violation: uq_book_val_manager)
MANAGER carrier-specific: First insert succeeded.
MANAGER carrier-specific: PASSED (Caught unique violation: uq_book_val_manager_carrier)
AGENT all-carrier: First insert succeeded.
AGENT all-carrier: PASSED (Caught unique violation: uq_book_val_agent)
AGENT carrier-specific: First insert succeeded.
AGENT carrier-specific: PASSED (Caught unique violation: uq_book_val_agent_carrier)

Testing Constraints on book_cohort_snapshots...
GLOBAL all-carrier cohort: First insert succeeded.
GLOBAL all-carrier cohort: PASSED (Caught unique violation: uq_book_cohort_global)
GLOBAL carrier-specific cohort: First insert succeeded.
GLOBAL carrier-specific cohort: PASSED (Caught unique violation: uq_book_cohort_global_carrier)
ORG all-carrier cohort: First insert succeeded.
ORG all-carrier cohort: PASSED (Caught unique violation: uq_book_cohort_org)
ORG carrier-specific cohort: First insert succeeded.
ORG carrier-specific cohort: PASSED (Caught unique violation: uq_book_cohort_org_carrier)
MANAGER all-carrier cohort: First insert succeeded.
MANAGER all-carrier cohort: PASSED (Caught unique violation: uq_book_cohort_manager)
MANAGER carrier-specific cohort: First insert succeeded.
MANAGER carrier-specific cohort: PASSED (Caught unique violation: uq_book_cohort_manager_carrier)
AGENT all-carrier cohort: First insert succeeded.
AGENT all-carrier cohort: PASSED (Caught unique violation: uq_book_cohort_agent)
AGENT carrier-specific cohort: First insert succeeded.
AGENT carrier-specific cohort: PASSED (Caught unique violation: uq_book_cohort_agent_carrier)

Testing Constraints on book_concentration_snapshots...
GLOBAL concentration: First insert succeeded.
GLOBAL concentration: PASSED (Caught unique violation: uq_book_conc_global)
ORG concentration: First insert succeeded.
ORG concentration: PASSED (Caught unique violation: uq_book_conc_org)
```
