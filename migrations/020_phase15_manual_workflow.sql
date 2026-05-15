BEGIN;

-- 1. Alter application_status ENUM
ALTER TYPE application_status ADD VALUE IF NOT EXISTS 'IN_UNDERWRITING';
ALTER TYPE application_status ADD VALUE IF NOT EXISTS 'ISSUED';
ALTER TYPE application_status ADD VALUE IF NOT EXISTS 'PLACED';

-- 2. Add reconciliation columns to policy_commissions
-- Create ENUM for reconciliation_status
DO $$ BEGIN
    CREATE TYPE reconciliation_status AS ENUM ('PENDING', 'PAYMENT_CONFIRMED', 'COMMISSION_CONFIRMED', 'RECONCILIATION_NEEDED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

ALTER TABLE policy_commissions 
ADD COLUMN IF NOT EXISTS confirmed_commission_amount NUMERIC(10,2),
ADD COLUMN IF NOT EXISTS payment_confirmed_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS payment_confirmed_by UUID REFERENCES users(id),
ADD COLUMN IF NOT EXISTS has_discrepancy BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS payment_notes TEXT,
ADD COLUMN IF NOT EXISTS reconciliation_status reconciliation_status DEFAULT 'PENDING';

CREATE INDEX IF NOT EXISTS idx_policy_commissions_reconciliation ON policy_commissions(reconciliation_status) WHERE reconciliation_status != 'PENDING';
CREATE INDEX IF NOT EXISTS idx_policy_commissions_discrepancy ON policy_commissions(has_discrepancy) WHERE has_discrepancy = true;

-- 3. Create application_attachments
CREATE TABLE IF NOT EXISTS application_attachments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    policy_commission_id UUID REFERENCES policy_commissions(id) ON DELETE CASCADE,
    uploaded_by UUID NOT NULL REFERENCES users(id),
    file_url TEXT NOT NULL,
    file_name TEXT NOT NULL,
    file_type TEXT,
    attachment_kind TEXT, -- e.g., 'EVIDENCE', 'CARRIER_EMAIL', 'NOTE'
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_application_attachments_app_id ON application_attachments(application_id);
CREATE INDEX IF NOT EXISTS idx_application_attachments_commission_id ON application_attachments(policy_commission_id);

COMMIT;
