-- Phase 34: Book Composition, Carrier Mix, and Lifetime Value Visibility

CREATE TABLE IF NOT EXISTS public.book_value_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    snapshot_date DATE NOT NULL,
    scope_type TEXT NOT NULL CHECK (scope_type IN ('GLOBAL','ORG','MANAGER','AGENT')),
    organization_id UUID NULL REFERENCES public.organizations(id),
    target_user_id UUID NULL REFERENCES public.users(id),
    carrier_id UUID NULL REFERENCES public.carriers(id),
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
    lapsed_policies INTEGER NOT NULL DEFAULT 0,
    cancelled_policies INTEGER NOT NULL DEFAULT 0,
    annual_premium_total NUMERIC(12,2) NOT NULL DEFAULT 0,
    face_amount_total NUMERIC(14,2) NOT NULL DEFAULT 0,
    gross_commission NUMERIC(12,2) NOT NULL DEFAULT 0,
    paid_commission NUMERIC(12,2) NOT NULL DEFAULT 0,
    total_reversal_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    total_recovered_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    outstanding_chargeback_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    net_after_chargebacks NUMERIC(12,2) NOT NULL DEFAULT 0,
    allocated_ad_spend NUMERIC(12,2) NOT NULL DEFAULT 0,
    net_after_chargebacks_and_spend NUMERIC(12,2) NOT NULL DEFAULT 0,
    
    -- Quality metrics
    persistency_30 NUMERIC(12,6) NOT NULL DEFAULT 0,
    persistency_60 NUMERIC(12,6) NOT NULL DEFAULT 0,
    persistency_90 NUMERIC(12,6) NOT NULL DEFAULT 0,
    chargeback_case_count INTEGER NOT NULL DEFAULT 0,
    chargeback_case_rate NUMERIC(12,6) NOT NULL DEFAULT 0,
    chargeback_reversal_rate NUMERIC(12,6) NOT NULL DEFAULT 0,
    
    -- Composition metrics
    active_producer_count INTEGER NOT NULL DEFAULT 0,
    active_agency_count INTEGER NOT NULL DEFAULT 0,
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


CREATE TABLE IF NOT EXISTS public.book_cohort_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cohort_month DATE NOT NULL,
    snapshot_date DATE NOT NULL,
    scope_type TEXT NOT NULL CHECK (scope_type IN ('GLOBAL','ORG','MANAGER','AGENT')),
    organization_id UUID NULL REFERENCES public.organizations(id),
    target_user_id UUID NULL REFERENCES public.users(id),
    carrier_id UUID NULL REFERENCES public.carriers(id),
    CHECK (
        (scope_type = 'GLOBAL' AND organization_id IS NULL AND target_user_id IS NULL) OR
        (scope_type = 'ORG' AND organization_id IS NOT NULL AND target_user_id IS NULL) OR
        (scope_type = 'MANAGER' AND organization_id IS NOT NULL AND target_user_id IS NOT NULL) OR
        (scope_type = 'AGENT' AND organization_id IS NOT NULL AND target_user_id IS NOT NULL)
    ),
    
    -- Metrics
    issued_policies INTEGER NOT NULL DEFAULT 0,
    placed_policies INTEGER NOT NULL DEFAULT 0,
    active_in_force INTEGER NOT NULL DEFAULT 0,
    lapsed_policies INTEGER NOT NULL DEFAULT 0,
    cancelled_policies INTEGER NOT NULL DEFAULT 0,
    annual_premium_total NUMERIC(12,2) NOT NULL DEFAULT 0,
    gross_commission NUMERIC(12,2) NOT NULL DEFAULT 0,
    total_reversal_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    total_recovered_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    net_after_chargebacks NUMERIC(12,2) NOT NULL DEFAULT 0,
    allocated_ad_spend NUMERIC(12,2) NOT NULL DEFAULT 0,
    net_after_chargebacks_and_spend NUMERIC(12,2) NOT NULL DEFAULT 0,
    persistency_30 NUMERIC(12,6) NOT NULL DEFAULT 0,
    persistency_60 NUMERIC(12,6) NOT NULL DEFAULT 0,
    persistency_90 NUMERIC(12,6) NOT NULL DEFAULT 0,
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


CREATE TABLE IF NOT EXISTS public.book_concentration_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    snapshot_date DATE NOT NULL,
    scope_type TEXT NOT NULL CHECK (scope_type IN ('GLOBAL','ORG')),
    organization_id UUID NULL REFERENCES public.organizations(id),
    CHECK (
        (scope_type = 'GLOBAL' AND organization_id IS NULL) OR
        (scope_type = 'ORG' AND organization_id IS NOT NULL)
    ),
    
    -- Financial metrics (based on net_after_chargebacks_and_spend)
    top_1_carrier_share NUMERIC(12,6) NOT NULL DEFAULT 0,
    top_3_carrier_share NUMERIC(12,6) NOT NULL DEFAULT 0,
    top_1_agency_share NUMERIC(12,6) NOT NULL DEFAULT 0,
    top_5_agency_share NUMERIC(12,6) NOT NULL DEFAULT 0,
    top_1_manager_share NUMERIC(12,6) NOT NULL DEFAULT 0,
    top_5_manager_share NUMERIC(12,6) NOT NULL DEFAULT 0,
    top_1_producer_share NUMERIC(12,6) NOT NULL DEFAULT 0,
    top_10_producer_share NUMERIC(12,6) NOT NULL DEFAULT 0,

    -- Book metrics (based on active_in_force)
    book_top_1_carrier_share NUMERIC(12,6) NOT NULL DEFAULT 0,
    book_top_3_carrier_share NUMERIC(12,6) NOT NULL DEFAULT 0,
    book_top_1_agency_share NUMERIC(12,6) NOT NULL DEFAULT 0,
    book_top_5_agency_share NUMERIC(12,6) NOT NULL DEFAULT 0,
    book_top_1_manager_share NUMERIC(12,6) NOT NULL DEFAULT 0,
    book_top_5_manager_share NUMERIC(12,6) NOT NULL DEFAULT 0,
    book_top_1_producer_share NUMERIC(12,6) NOT NULL DEFAULT 0,
    book_top_10_producer_share NUMERIC(12,6) NOT NULL DEFAULT 0,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Partial Unique Indexes for book_concentration_snapshots
CREATE UNIQUE INDEX IF NOT EXISTS uq_book_conc_global 
ON public.book_concentration_snapshots (snapshot_date) 
WHERE scope_type = 'GLOBAL';

CREATE UNIQUE INDEX IF NOT EXISTS uq_book_conc_org 
ON public.book_concentration_snapshots (snapshot_date, organization_id) 
WHERE scope_type = 'ORG';
