BEGIN;

-- 1. Create pay_periods table
CREATE TABLE IF NOT EXISTS pay_periods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NULL REFERENCES organizations(id) ON DELETE CASCADE,
    period_type TEXT NOT NULL CHECK (period_type IN ('WEEKLY', 'BIWEEKLY', 'MONTHLY')),
    period_start_date DATE NOT NULL,
    period_end_date DATE NOT NULL,
    payout_date DATE NULL,
    status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'OPEN', 'LOCKED', 'CLOSED')),
    locked_by UUID NULL REFERENCES users(id),
    locked_at TIMESTAMPTZ NULL,
    closed_by UUID NULL REFERENCES users(id),
    closed_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_pay_periods_org_dates ON pay_periods(organization_id, period_start_date, period_end_date);
CREATE INDEX IF NOT EXISTS idx_pay_periods_status_dates ON pay_periods(status, period_end_date);

-- 2. Create producer_statements table
CREATE TABLE IF NOT EXISTS producer_statements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pay_period_id UUID NOT NULL REFERENCES pay_periods(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    gross_confirmed_commission NUMERIC(12,2) DEFAULT 0.00,
    adjustments_total NUMERIC(12,2) DEFAULT 0.00,
    chargebacks_total NUMERIC(12,2) DEFAULT 0.00,
    net_payable NUMERIC(12,2) DEFAULT 0.00,
    status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'LOCKED', 'FINALIZED', 'PAID')),
    generated_at TIMESTAMPTZ DEFAULT NOW(),
    generated_by UUID NULL REFERENCES users(id),
    locked_at TIMESTAMPTZ NULL,
    paid_at TIMESTAMPTZ NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_producer_statements_period_user ON producer_statements(pay_period_id, user_id);

-- 3. Create agency_statements table
CREATE TABLE IF NOT EXISTS agency_statements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pay_period_id UUID NOT NULL REFERENCES pay_periods(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    gross_reconciled_commission NUMERIC(12,2) DEFAULT 0.00,
    producer_payout_total NUMERIC(12,2) DEFAULT 0.00,
    retained_override_total NUMERIC(12,2) DEFAULT 0.00,
    adjustments_total NUMERIC(12,2) DEFAULT 0.00,
    chargebacks_total NUMERIC(12,2) DEFAULT 0.00,
    net_settlement_amount NUMERIC(12,2) DEFAULT 0.00,
    status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'LOCKED', 'FINALIZED', 'PAID')),
    generated_at TIMESTAMPTZ DEFAULT NOW(),
    generated_by UUID NULL REFERENCES users(id),
    locked_at TIMESTAMPTZ NULL,
    paid_at TIMESTAMPTZ NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_agency_statements_period_org ON agency_statements(pay_period_id, organization_id);

-- 4. Modify policy_commissions to add payout and period linkage
ALTER TABLE policy_commissions 
ADD COLUMN IF NOT EXISTS payout_status TEXT DEFAULT 'EXPECTED' CHECK (payout_status IN ('EXPECTED', 'PENDING_CONFIRMATION', 'CONFIRMED_PAYABLE', 'HELD', 'PAID', 'REVERSED')),
ADD COLUMN IF NOT EXISTS pay_period_id UUID NULL REFERENCES pay_periods(id);
-- Important: Dropped bidirectional line references to avoid circular dependency as instructed.

-- 5. Create producer_statement_lines table
CREATE TABLE IF NOT EXISTS producer_statement_lines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    producer_statement_id UUID NOT NULL REFERENCES producer_statements(id) ON DELETE CASCADE,
    policy_commission_id UUID NULL REFERENCES policy_commissions(id) ON DELETE SET NULL,
    line_type TEXT NOT NULL CHECK (line_type IN ('COMMISSION', 'ADJUSTMENT', 'CHARGEBACK', 'MANUAL')),
    application_id UUID NULL REFERENCES applications(id),
    policy_id UUID NULL REFERENCES policies(id),
    carrier_id UUID NULL,
    description TEXT,
    expected_commission_amount NUMERIC(12,2) NULL,
    confirmed_commission_amount NUMERIC(12,2) NULL,
    payable_amount NUMERIC(12,2) NOT NULL,
    calc_snapshot JSONB NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_prod_lines_statement ON producer_statement_lines(producer_statement_id);
CREATE INDEX IF NOT EXISTS idx_prod_lines_commission ON producer_statement_lines(policy_commission_id);

-- 6. Create agency_statement_lines table
CREATE TABLE IF NOT EXISTS agency_statement_lines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agency_statement_id UUID NOT NULL REFERENCES agency_statements(id) ON DELETE CASCADE,
    policy_commission_id UUID NULL REFERENCES policy_commissions(id) ON DELETE SET NULL,
    line_type TEXT NOT NULL CHECK (line_type IN ('COMMISSION', 'ADJUSTMENT', 'CHARGEBACK', 'MANUAL')),
    description TEXT,
    gross_commission_amount NUMERIC(12,2) DEFAULT 0.00,
    producer_payout_amount NUMERIC(12,2) DEFAULT 0.00,
    retained_override_amount NUMERIC(12,2) DEFAULT 0.00,
    net_amount NUMERIC(12,2) NOT NULL,
    calc_snapshot JSONB NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_agency_lines_statement ON agency_statement_lines(agency_statement_id);
CREATE INDEX IF NOT EXISTS idx_agency_lines_commission ON agency_statement_lines(policy_commission_id);

-- 7. Create commission_adjustments table
CREATE TABLE IF NOT EXISTS commission_adjustments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID NULL REFERENCES users(id) ON DELETE CASCADE,
    policy_commission_id UUID NULL REFERENCES policy_commissions(id) ON DELETE SET NULL,
    pay_period_id UUID NULL REFERENCES pay_periods(id) ON DELETE SET NULL,
    adjustment_type TEXT NOT NULL CHECK (adjustment_type IN ('POSITIVE_ADJUSTMENT', 'NEGATIVE_ADJUSTMENT', 'CHARGEBACK', 'MANUAL_CORRECTION', 'CARRY_FORWARD')),
    amount NUMERIC(12,2) NOT NULL,
    note TEXT NOT NULL,
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_resolved BOOLEAN DEFAULT false
);

COMMIT;
