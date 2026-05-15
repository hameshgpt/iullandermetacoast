BEGIN;

-- 1. Create payout_batches table
CREATE TABLE IF NOT EXISTS payout_batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NULL REFERENCES organizations(id),
    pay_period_id UUID NULL REFERENCES pay_periods(id),
    batch_type TEXT NOT NULL CHECK (batch_type IN ('PRODUCER', 'AGENCY', 'MIXED')),
    status TEXT NOT NULL CHECK (status IN (
        'DRAFT',
        'PENDING_APPROVAL',
        'APPROVED',
        'PARTIALLY_PAID',
        'PAID',
        'RECONCILING',
        'RECONCILED',
        'CLOSED',
        'CANCELLED'
    )),
    title TEXT NOT NULL,
    description TEXT NULL,
    created_by_user_id UUID NOT NULL REFERENCES users(id),
    approved_by_user_id UUID NULL REFERENCES users(id),
    approved_at TIMESTAMPTZ NULL,
    closed_by_user_id UUID NULL REFERENCES users(id),
    closed_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_payout_batches_status_created ON payout_batches(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payout_batches_org_status ON payout_batches(organization_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payout_batches_period ON payout_batches(pay_period_id);

-- 2. Create payout_batch_items table
CREATE TABLE IF NOT EXISTS payout_batch_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payout_batch_id UUID NOT NULL REFERENCES payout_batches(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id),
    statement_type TEXT NOT NULL CHECK (statement_type IN ('PRODUCER', 'AGENCY')),
    producer_statement_id UUID NULL REFERENCES producer_statements(id),
    agency_statement_id UUID NULL REFERENCES agency_statements(id),
    payee_user_id UUID NULL REFERENCES users(id),
    payee_organization_id UUID NULL REFERENCES organizations(id),
    expected_amount NUMERIC(12,2) NOT NULL,
    approved_amount NUMERIC(12,2) NOT NULL,
    paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    variance_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    status TEXT NOT NULL CHECK (status IN (
        'DRAFT',
        'APPROVED',
        'PARTIALLY_PAID',
        'PAID',
        'VARIANCE',
        'RECONCILED',
        'CANCELLED'
    )),
    calc_snapshot JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Constraint: exactly one statement reference
ALTER TABLE payout_batch_items 
ADD CONSTRAINT chk_one_statement_ref 
CHECK (
    (producer_statement_id IS NOT NULL AND agency_statement_id IS NULL) OR
    (agency_statement_id IS NOT NULL AND producer_statement_id IS NULL)
);

-- Constraint: prevent duplicate payable items for the same statement unless cancelled/void
-- A partial unique index ensures only one ACTIVE payable exists for a given statement at a time.
CREATE UNIQUE INDEX IF NOT EXISTS idx_pbi_unique_prod_stmt 
ON payout_batch_items(producer_statement_id) 
WHERE status != 'CANCELLED' AND producer_statement_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_pbi_unique_agency_stmt 
ON payout_batch_items(agency_statement_id) 
WHERE status != 'CANCELLED' AND agency_statement_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_pbi_batch_status ON payout_batch_items(payout_batch_id, status);
CREATE INDEX IF NOT EXISTS idx_pbi_org_status ON payout_batch_items(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_pbi_payee_user ON payout_batch_items(payee_user_id, status);
CREATE INDEX IF NOT EXISTS idx_pbi_payee_org ON payout_batch_items(payee_organization_id, status);

-- 3. Create disbursements table
CREATE TABLE IF NOT EXISTS disbursements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NULL REFERENCES organizations(id),
    payout_batch_id UUID NULL REFERENCES payout_batches(id),
    payment_method TEXT NOT NULL CHECK (payment_method IN (
        'ACH',
        'WIRE',
        'CHECK',
        'INTERNAL_TRANSFER',
        'MANUAL',
        'OTHER'
    )),
    reference_number TEXT NULL,
    external_reference TEXT NULL,
    paid_to_name TEXT NOT NULL,
    paid_to_user_id UUID NULL REFERENCES users(id),
    paid_to_organization_id UUID NULL REFERENCES organizations(id),
    gross_amount NUMERIC(12,2) NOT NULL,
    paid_at TIMESTAMPTZ NOT NULL,
    status TEXT NOT NULL CHECK (status IN (
        'RECORDED',
        'VOIDED',
        'RECONCILED',
        'PARTIALLY_ALLOCATED',
        'FULLY_ALLOCATED'
    )),
    notes TEXT NULL,
    recorded_by_user_id UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_disb_batch ON disbursements(payout_batch_id, paid_at DESC);
CREATE INDEX IF NOT EXISTS idx_disb_user ON disbursements(paid_to_user_id, paid_at DESC);
CREATE INDEX IF NOT EXISTS idx_disb_org ON disbursements(paid_to_organization_id, paid_at DESC);
CREATE INDEX IF NOT EXISTS idx_disb_ref ON disbursements(reference_number);

-- 4. Create disbursement_allocations table
CREATE TABLE IF NOT EXISTS disbursement_allocations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    disbursement_id UUID NOT NULL REFERENCES disbursements(id) ON DELETE CASCADE,
    payout_batch_item_id UUID NOT NULL REFERENCES payout_batch_items(id) ON DELETE CASCADE,
    allocated_amount NUMERIC(12,2) NOT NULL,
    created_by_user_id UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_disb_alloc_disbursement ON disbursement_allocations(disbursement_id);
CREATE INDEX IF NOT EXISTS idx_disb_alloc_item ON disbursement_allocations(payout_batch_item_id);

-- One allocation record per disbursement/item pair
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_disb_alloc 
ON disbursement_allocations(disbursement_id, payout_batch_item_id);

-- 5. Create cash_reconciliation_entries table
CREATE TABLE IF NOT EXISTS cash_reconciliation_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NULL REFERENCES organizations(id),
    payout_batch_item_id UUID NULL REFERENCES payout_batch_items(id),
    disbursement_id UUID NULL REFERENCES disbursements(id),
    reconciliation_type TEXT NOT NULL CHECK (reconciliation_type IN (
        'MATCHED',
        'SHORT_PAY',
        'OVERPAY',
        'UNMATCHED_DISBURSEMENT',
        'VOID',
        'WRITE_OFF',
        'CARRY_FORWARD',
        'OTHER'
    )),
    expected_amount NUMERIC(12,2) NULL,
    actual_amount NUMERIC(12,2) NULL,
    variance_amount NUMERIC(12,2) NULL,
    status TEXT NOT NULL CHECK (status IN (
        'OPEN',
        'RESOLVED'
    )),
    note TEXT NULL,
    resolved_by_user_id UUID NULL REFERENCES users(id),
    resolved_at TIMESTAMPTZ NULL,
    created_by_user_id UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_cash_recon_status_created ON cash_reconciliation_entries(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cash_recon_item ON cash_reconciliation_entries(payout_batch_item_id, status);
CREATE INDEX IF NOT EXISTS idx_cash_recon_disb ON cash_reconciliation_entries(disbursement_id, status);

COMMIT;
