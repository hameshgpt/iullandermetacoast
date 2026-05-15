-- 037_phase31_chargeback_accounting.sql

-- 1. Create chargeback_cases table
CREATE TABLE IF NOT EXISTS public.chargeback_cases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id),
    agent_id UUID NULL REFERENCES public.users(id),
    policy_id UUID NULL REFERENCES public.policies(id),
    application_id UUID NULL REFERENCES public.applications(id),
    policy_commission_id UUID NULL REFERENCES public.policy_commissions(id),
    status TEXT NOT NULL CHECK (status IN ('OPEN', 'PARTIALLY_RECOVERED', 'RECOVERED', 'WRITTEN_OFF', 'VOID')),
    reason_code TEXT NOT NULL,
    opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    opened_by_user_id UUID NULL REFERENCES public.users(id),
    notes TEXT NULL,
    CONSTRAINT chk_chargeback_case_source CHECK (
        policy_commission_id IS NOT NULL OR 
        policy_id IS NOT NULL OR 
        application_id IS NOT NULL
    )
);

CREATE INDEX IF NOT EXISTS idx_chargeback_cases_org ON public.chargeback_cases(organization_id);
CREATE INDEX IF NOT EXISTS idx_chargeback_cases_agent ON public.chargeback_cases(agent_id);
CREATE INDEX IF NOT EXISTS idx_chargeback_cases_policy ON public.chargeback_cases(policy_id);
CREATE INDEX IF NOT EXISTS idx_chargeback_cases_policy_comm ON public.chargeback_cases(policy_commission_id);
CREATE INDEX IF NOT EXISTS idx_chargeback_cases_status ON public.chargeback_cases(status);

-- 2. Create chargeback_entries table
CREATE TABLE IF NOT EXISTS public.chargeback_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    chargeback_case_id UUID NOT NULL REFERENCES public.chargeback_cases(id) ON DELETE CASCADE,
    entry_type TEXT NOT NULL CHECK (entry_type IN ('REVERSAL', 'RECOVERY', 'ADJUSTMENT', 'WRITE_OFF')),
    effective_at TIMESTAMPTZ NOT NULL,
    amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by_user_id UUID NULL REFERENCES public.users(id),
    note TEXT NULL
);

CREATE INDEX IF NOT EXISTS idx_chargeback_entries_case ON public.chargeback_entries(chargeback_case_id);
CREATE INDEX IF NOT EXISTS idx_chargeback_entries_effective_at ON public.chargeback_entries(effective_at);
