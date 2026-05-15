-- 040_phase33_snapshot_constraint_repair.sql

-- 1. Remove dangerous nullable constraints
ALTER TABLE public.executive_metric_snapshots
DROP CONSTRAINT IF EXISTS uq_exec_metric_snapshot;

ALTER TABLE public.executive_benchmark_snapshots
DROP CONSTRAINT IF EXISTS uq_exec_benchmark_snapshot;

-- 2. Add target_user_id to benchmark snapshots
ALTER TABLE public.executive_benchmark_snapshots
ADD COLUMN IF NOT EXISTS target_user_id UUID NULL REFERENCES public.users(id);

-- 3. Delete old MANAGER_GROUP benchmark rows
-- Old MANAGER_GROUP benchmark rows did not have target_user_id and cannot be safely repaired.
-- They are derived snapshot data and should be regenerated after this migration.
DELETE FROM public.executive_benchmark_snapshots
WHERE benchmark_type = 'MANAGER_GROUP'
  AND target_user_id IS NULL;

-- 4. Replace benchmark shape constraints
ALTER TABLE public.executive_benchmark_snapshots
DROP CONSTRAINT IF EXISTS chk_exec_benchmark_shape;

ALTER TABLE public.executive_benchmark_snapshots
ADD CONSTRAINT chk_exec_benchmark_shape CHECK (
    (benchmark_type = 'NETWORK' AND organization_id IS NULL AND target_user_id IS NULL) OR
    (benchmark_type = 'ORG' AND organization_id IS NOT NULL AND target_user_id IS NULL) OR
    (benchmark_type = 'MANAGER_GROUP' AND organization_id IS NOT NULL AND target_user_id IS NOT NULL)
);

-- 5. Update existing invalid data using a deterministic CTE
WITH primary_memberships AS (
    SELECT DISTINCT ON (user_id)
        user_id,
        organization_id
    FROM public.organization_memberships
    WHERE is_primary = true
    ORDER BY user_id, organization_id
)
UPDATE public.executive_metric_snapshots ems
SET organization_id = pm.organization_id
FROM primary_memberships pm
WHERE ems.target_user_id = pm.user_id
  AND ems.scope_type IN ('MANAGER', 'AGENT')
  AND ems.organization_id IS NULL;

DELETE FROM public.executive_metric_snapshots
WHERE scope_type IN ('MANAGER', 'AGENT') AND organization_id IS NULL;

-- 6. Update metric shape constraints to enforce org scoping for MANAGER and AGENT
ALTER TABLE public.executive_metric_snapshots
DROP CONSTRAINT IF EXISTS chk_exec_metric_scope_shape;

ALTER TABLE public.executive_metric_snapshots
ADD CONSTRAINT chk_exec_metric_scope_shape CHECK (
    (scope_type = 'GLOBAL'  AND organization_id IS NULL AND target_user_id IS NULL) OR
    (scope_type = 'ORG'     AND organization_id IS NOT NULL AND target_user_id IS NULL) OR
    (scope_type = 'MANAGER' AND organization_id IS NOT NULL AND target_user_id IS NOT NULL) OR
    (scope_type = 'AGENT'   AND organization_id IS NOT NULL AND target_user_id IS NOT NULL)
);

-- 7. Add strict metric_key validation
-- Delete invalid benchmark metric rows before enforcing the metric key whitelist.
-- Benchmark snapshots are derived data and can be regenerated.
DELETE FROM public.executive_benchmark_snapshots
WHERE metric_key NOT IN (
  'issued_policies',
  'placed_policies',
  'active_in_force',
  'persistency_30',
  'persistency_60',
  'persistency_90',
  'gross_commission',
  'paid_commission',
  'allocated_ad_spend',
  'cpa_issued',
  'cpa_placed',
  'chargeback_case_rate',
  'chargeback_reversal_rate',
  'net_after_chargebacks',
  'net_after_chargebacks_and_spend',
  'revenue_per_agent'
);

ALTER TABLE public.executive_benchmark_snapshots
DROP CONSTRAINT IF EXISTS chk_exec_benchmark_metric_key;

ALTER TABLE public.executive_benchmark_snapshots
ADD CONSTRAINT chk_exec_benchmark_metric_key CHECK (metric_key IN (
  'issued_policies',
  'placed_policies',
  'active_in_force',
  'persistency_30',
  'persistency_60',
  'persistency_90',
  'gross_commission',
  'paid_commission',
  'allocated_ad_spend',
  'cpa_issued',
  'cpa_placed',
  'chargeback_case_rate',
  'chargeback_reversal_rate',
  'net_after_chargebacks',
  'net_after_chargebacks_and_spend',
  'revenue_per_agent'
));

-- 8. Dedupe metric snapshots before creating strict partial unique indexes.
WITH ranked AS (
    SELECT
        ctid,
        ROW_NUMBER() OVER (
            PARTITION BY snapshot_date, scope_type, organization_id, target_user_id
            ORDER BY created_at DESC, id DESC
        ) AS rn
    FROM public.executive_metric_snapshots
)
DELETE FROM public.executive_metric_snapshots ems
USING ranked r
WHERE ems.ctid = r.ctid
  AND r.rn > 1;

-- 9. Create partial unique indexes for metrics
DROP INDEX IF EXISTS public.uq_exec_metric_global;
CREATE UNIQUE INDEX uq_exec_metric_global 
    ON public.executive_metric_snapshots(snapshot_date) 
    WHERE scope_type = 'GLOBAL';

DROP INDEX IF EXISTS public.uq_exec_metric_org;
CREATE UNIQUE INDEX uq_exec_metric_org 
    ON public.executive_metric_snapshots(snapshot_date, organization_id) 
    WHERE scope_type = 'ORG';

DROP INDEX IF EXISTS public.uq_exec_metric_manager;
CREATE UNIQUE INDEX uq_exec_metric_manager 
    ON public.executive_metric_snapshots(snapshot_date, organization_id, target_user_id) 
    WHERE scope_type = 'MANAGER';

DROP INDEX IF EXISTS public.uq_exec_metric_agent;
CREATE UNIQUE INDEX uq_exec_metric_agent 
    ON public.executive_metric_snapshots(snapshot_date, organization_id, target_user_id) 
    WHERE scope_type = 'AGENT';

-- 10. Dedupe benchmark snapshots before creating strict partial unique indexes.
WITH ranked AS (
    SELECT
        ctid,
        ROW_NUMBER() OVER (
            PARTITION BY snapshot_date, benchmark_type, organization_id, target_user_id, metric_key
            ORDER BY created_at DESC, id DESC
        ) AS rn
    FROM public.executive_benchmark_snapshots
)
DELETE FROM public.executive_benchmark_snapshots ebs
USING ranked r
WHERE ebs.ctid = r.ctid
  AND r.rn > 1;

-- 11. Create partial unique indexes for benchmarks
DROP INDEX IF EXISTS public.uq_exec_benchmark_network;
CREATE UNIQUE INDEX uq_exec_benchmark_network 
    ON public.executive_benchmark_snapshots(snapshot_date, metric_key) 
    WHERE benchmark_type = 'NETWORK';

DROP INDEX IF EXISTS public.uq_exec_benchmark_org;
CREATE UNIQUE INDEX uq_exec_benchmark_org 
    ON public.executive_benchmark_snapshots(snapshot_date, organization_id, metric_key) 
    WHERE benchmark_type = 'ORG';

DROP INDEX IF EXISTS public.uq_exec_benchmark_manager_group;
CREATE UNIQUE INDEX uq_exec_benchmark_manager_group 
    ON public.executive_benchmark_snapshots(snapshot_date, organization_id, target_user_id, metric_key) 
    WHERE benchmark_type = 'MANAGER_GROUP';
