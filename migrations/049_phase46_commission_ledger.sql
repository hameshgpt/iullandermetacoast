-- Migration: 049_phase46_commission_ledger
-- Description: Creates the immutable commission ledger for calculating and tracing compensation math.

CREATE TABLE IF NOT EXISTS public.commission_ledger_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
    policy_id UUID REFERENCES public.policies(id) ON DELETE RESTRICT,
    carrier_id UUID REFERENCES public.carriers(id),
    client_reference TEXT,
    
    -- Context of the policy sale
    producer_user_id UUID REFERENCES public.users(id),
    manager_user_id UUID REFERENCES public.users(id),
    
    -- Ledger Ownership (Who does this money belong to?)
    payee_user_id UUID REFERENCES public.users(id),
    payee_type TEXT NOT NULL CHECK (payee_type IN ('AGENCY', 'PRODUCER', 'MANAGER', 'SYSTEM')),
    
    entry_type TEXT NOT NULL CHECK (entry_type IN (
        'COMMISSION_EARNED', 'AGENT_PAYOUT', 'MANAGER_OVERRIDE', 'AGENCY_SPREAD', 
        'CHARGEBACK_DEBIT', 'RECOVERY_CREDIT', 'ADJUSTMENT'
    )),
    
    product_type TEXT,
    
    annual_premium NUMERIC(12,2),
    commissionable_premium NUMERIC(12,2),
    
    -- Percentages stored as whole numbers (e.g. 145.00 = 145%)
    agency_contract_percent NUMERIC(8,4),
    user_payout_percent NUMERIC(8,4),
    manager_override_percent NUMERIC(8,4),
    
    -- Monetary Value
    amount NUMERIC(12,2) NOT NULL,
    
    -- Periods
    statement_period TEXT NOT NULL,
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    
    -- Source Traceability
    source_table TEXT NOT NULL,
    source_id UUID NOT NULL,
    calculation_version INTEGER NOT NULL DEFAULT 1,
    
    -- Deterministic Idempotency
    dedupe_key TEXT UNIQUE NOT NULL,
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by_user_id UUID REFERENCES public.users(id),
    metadata JSONB
);

-- Sign Convention Enforcement
ALTER TABLE public.commission_ledger_entries ADD CONSTRAINT chk_ledger_amount_sign CHECK (
    (entry_type IN ('COMMISSION_EARNED', 'AGENT_PAYOUT', 'MANAGER_OVERRIDE', 'AGENCY_SPREAD', 'RECOVERY_CREDIT') AND amount >= 0) OR
    (entry_type = 'CHARGEBACK_DEBIT' AND amount <= 0) OR
    (entry_type = 'ADJUSTMENT')
);

-- Indexes for querying statements
CREATE INDEX IF NOT EXISTS idx_commission_ledger_org_period ON public.commission_ledger_entries(organization_id, statement_period);
CREATE INDEX IF NOT EXISTS idx_commission_ledger_payee_period ON public.commission_ledger_entries(payee_user_id, statement_period);
CREATE INDEX IF NOT EXISTS idx_commission_ledger_source ON public.commission_ledger_entries(source_table, source_id);

-- Immutability Trigger: Ledger entries are append-only. No updates allowed.
CREATE OR REPLACE FUNCTION public.trg_enforce_ledger_immutability()
RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'Commission ledger entries are immutable. Please create an ADJUSTMENT or REVERSAL entry instead.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_commission_ledger_immutability ON public.commission_ledger_entries;
CREATE TRIGGER trg_commission_ledger_immutability
BEFORE UPDATE OR DELETE ON public.commission_ledger_entries
FOR EACH ROW
EXECUTE FUNCTION public.trg_enforce_ledger_immutability();
