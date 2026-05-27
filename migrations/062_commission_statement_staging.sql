-- Migration 062: Carrier Statement Import Staging Tables
-- These tables store raw carrier statement CSVs for preview/match/apply workflow.
-- No commission row mutations happen on upload — data stays in staging until explicitly applied.

-- 1. Statement Batches — one per uploaded CSV file
CREATE TABLE IF NOT EXISTS commission_statement_batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
    carrier_id UUID REFERENCES carriers(id),
    carrier_name TEXT,
    statement_date DATE NOT NULL,
    statement_period TEXT,
    source_filename TEXT,
    uploaded_by_user_id UUID NOT NULL REFERENCES users(id),
    
    -- Batch-level rollup stats
    total_rows INTEGER DEFAULT 0,
    matched_rows INTEGER DEFAULT 0,
    unmatched_rows INTEGER DEFAULT 0,
    applied_rows INTEGER DEFAULT 0,
    variance_rows INTEGER DEFAULT 0,
    chargeback_rows INTEGER DEFAULT 0,
    total_commission_amount NUMERIC(12,2) DEFAULT 0,
    total_chargeback_amount NUMERIC(12,2) DEFAULT 0,
    
    -- Lifecycle
    status TEXT NOT NULL DEFAULT 'UPLOADED' CHECK (
        status IN ('UPLOADED', 'MATCHING', 'PREVIEW_READY', 'PARTIALLY_APPLIED', 'FULLY_APPLIED', 'CANCELLED')
    ),
    
    -- Idempotency: hash of entire file content to prevent re-upload
    file_content_hash TEXT,
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Prevent duplicate uploads of same file
    CONSTRAINT uq_statement_batch_file_hash UNIQUE (organization_id, file_content_hash)
);

-- 2. Statement Rows — one per row in the uploaded CSV
CREATE TABLE IF NOT EXISTS commission_statement_rows (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    batch_id UUID NOT NULL REFERENCES commission_statement_batches(id) ON DELETE CASCADE,
    
    -- Raw data preservation
    raw_row_json JSONB NOT NULL,
    source_row_number INTEGER NOT NULL,
    row_hash TEXT NOT NULL,
    
    -- Parsed fields (best-effort from CSV)
    carrier_name TEXT,
    policy_number TEXT,
    client_first_name TEXT,
    client_last_name TEXT,
    agent_name TEXT,
    premium_amount NUMERIC(12,2),
    commission_amount NUMERIC(12,2),
    chargeback_amount NUMERIC(12,2),
    statement_date DATE,
    paid_date DATE,
    effective_date DATE,
    transaction_type TEXT,
    product_type TEXT,
    notes TEXT,
    
    -- Matching results
    match_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (
        match_status IN ('PENDING', 'MATCHED', 'UNMATCHED', 'AMOUNT_VARIANCE', 'DUPLICATE', 'CHARGEBACK', 'NEEDS_REVIEW', 'APPLIED', 'SKIPPED')
    ),
    match_confidence TEXT CHECK (
        match_confidence IN ('EXACT', 'HIGH', 'MEDIUM', 'LOW', 'MANUAL')
    ),
    match_method TEXT,
    matched_policy_commission_id UUID REFERENCES policy_commissions(id),
    matched_policy_id UUID REFERENCES policies(id),
    
    -- Variance tracking
    variance_amount NUMERIC(12,2),
    variance_reason TEXT,
    
    -- Application tracking
    applied_at TIMESTAMPTZ,
    applied_by_user_id UUID REFERENCES users(id),
    
    -- Idempotency: prevent applying same statement row twice
    dedupe_key TEXT,
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Prevent duplicate rows within a batch
    CONSTRAINT uq_statement_row_batch_hash UNIQUE (batch_id, row_hash)
);

-- 3. Indexes for query performance
CREATE INDEX IF NOT EXISTS idx_statement_rows_batch ON commission_statement_rows(batch_id);
CREATE INDEX IF NOT EXISTS idx_statement_rows_status ON commission_statement_rows(match_status);
CREATE INDEX IF NOT EXISTS idx_statement_rows_policy ON commission_statement_rows(policy_number);
CREATE INDEX IF NOT EXISTS idx_statement_rows_matched ON commission_statement_rows(matched_policy_commission_id) WHERE matched_policy_commission_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_statement_batches_org ON commission_statement_batches(organization_id);
CREATE INDEX IF NOT EXISTS idx_statement_batches_carrier ON commission_statement_batches(carrier_id);
CREATE INDEX IF NOT EXISTS idx_statement_batches_status ON commission_statement_batches(status);
