-- 039_phase33_executive_snapshots.sql

CREATE TABLE IF NOT EXISTS public.executive_metric_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    snapshot_date DATE NOT NULL,
    scope_type TEXT NOT NULL CHECK (scope_type IN ('GLOBAL','ORG','MANAGER','AGENT')),
    organization_id UUID NULL REFERENCES public.organizations(id),
    target_user_id UUID NULL REFERENCES public.users(id),
    
    issued_policies INTEGER NOT NULL DEFAULT 0,
    placed_policies INTEGER NOT NULL DEFAULT 0,
    active_in_force INTEGER NOT NULL DEFAULT 0,
    
    persistency_30 NUMERIC(12,6) NOT NULL DEFAULT 0,
    persistency_60 NUMERIC(12,6) NOT NULL DEFAULT 0,
    persistency_90 NUMERIC(12,6) NOT NULL DEFAULT 0,
    
    gross_commission NUMERIC(12,2) NOT NULL DEFAULT 0,
    paid_commission NUMERIC(12,2) NOT NULL DEFAULT 0,
    allocated_ad_spend NUMERIC(12,2) NOT NULL DEFAULT 0,
    cpa_issued NUMERIC(12,2) NOT NULL DEFAULT 0,
    cpa_placed NUMERIC(12,2) NOT NULL DEFAULT 0,
    
    total_reversal_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    total_recovered_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    outstanding_chargeback_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    net_after_chargebacks NUMERIC(12,2) NOT NULL DEFAULT 0,
    net_after_chargebacks_and_spend NUMERIC(12,2) NOT NULL DEFAULT 0,
    
    chargeback_case_count INTEGER NOT NULL DEFAULT 0,
    chargeback_case_rate NUMERIC(12,6) NOT NULL DEFAULT 0,
    chargeback_reversal_rate NUMERIC(12,6) NOT NULL DEFAULT 0,
    unpaid_payout_exposure NUMERIC(12,2) NOT NULL DEFAULT 0,
    open_case_count INTEGER NOT NULL DEFAULT 0,
    unresolved_requirements_count INTEGER NOT NULL DEFAULT 0,
    
    revenue_per_agent NUMERIC(12,2) NULL,
    active_producer_count INTEGER NOT NULL DEFAULT 0,
    active_agency_count INTEGER NOT NULL DEFAULT 0,
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_exec_metric_scope_shape CHECK (
        (scope_type = 'GLOBAL'  AND organization_id IS NULL AND target_user_id IS NULL) OR
        (scope_type = 'ORG'     AND organization_id IS NOT NULL AND target_user_id IS NULL) OR
        (scope_type = 'MANAGER' AND organization_id IS NULL AND target_user_id IS NOT NULL) OR
        (scope_type = 'AGENT'   AND organization_id IS NULL AND target_user_id IS NOT NULL)
    ),
    
    CONSTRAINT uq_exec_metric_snapshot UNIQUE (snapshot_date, scope_type, organization_id, target_user_id)
);

CREATE INDEX IF NOT EXISTS idx_exec_metrics_date_scope
    ON public.executive_metric_snapshots(snapshot_date, scope_type);

CREATE INDEX IF NOT EXISTS idx_exec_metrics_org_date
    ON public.executive_metric_snapshots(organization_id, snapshot_date);

CREATE INDEX IF NOT EXISTS idx_exec_metrics_target_date
    ON public.executive_metric_snapshots(target_user_id, snapshot_date);

CREATE TABLE IF NOT EXISTS public.executive_benchmark_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    snapshot_date DATE NOT NULL,
    benchmark_type TEXT NOT NULL CHECK (benchmark_type IN ('NETWORK','ORG','MANAGER_GROUP')),
    organization_id UUID NULL REFERENCES public.organizations(id),
    metric_key TEXT NOT NULL,
    
    avg_value NUMERIC(12,6) NOT NULL,
    median_value NUMERIC(12,6) NOT NULL,
    p75_value NUMERIC(12,6) NOT NULL,
    p90_value NUMERIC(12,6) NOT NULL,
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    CONSTRAINT chk_exec_benchmark_shape CHECK (
        (benchmark_type = 'NETWORK' AND organization_id IS NULL) OR
        (benchmark_type IN ('ORG', 'MANAGER_GROUP') AND organization_id IS NOT NULL)
    ),
    
    CONSTRAINT uq_exec_benchmark_snapshot UNIQUE (snapshot_date, benchmark_type, organization_id, metric_key)
);

CREATE INDEX IF NOT EXISTS idx_exec_benchmarks_date_type
    ON public.executive_benchmark_snapshots(snapshot_date, benchmark_type);
