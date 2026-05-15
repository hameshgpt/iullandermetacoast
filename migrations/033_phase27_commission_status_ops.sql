BEGIN;

ALTER TABLE policy_commissions
ADD COLUMN commission_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (commission_status IN ('PENDING', 'PAID', 'CHARGEBACK')),
ADD COLUMN commission_status_updated_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN commission_status_updated_by UUID REFERENCES users(id);

CREATE TABLE commission_status_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    policy_commission_id UUID NOT NULL REFERENCES policy_commissions(id) ON DELETE CASCADE,
    policy_id UUID NOT NULL REFERENCES policies(id),
    application_id UUID NOT NULL REFERENCES applications(id),
    carrier_id UUID NOT NULL REFERENCES carriers(id),

    previous_status TEXT NOT NULL CHECK (previous_status IN ('PENDING', 'PAID', 'CHARGEBACK')),
    new_status TEXT NOT NULL CHECK (new_status IN ('PENDING', 'PAID', 'CHARGEBACK')),
    
    reason_code TEXT,
    note TEXT NOT NULL,
    amount_impact NUMERIC(10, 2),
    evidence_document_id UUID REFERENCES documents(id),

    changed_by_user_id UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_commission_status_history_pc_created ON commission_status_history(policy_commission_id, created_at DESC);
CREATE INDEX idx_commission_status_history_org_created ON commission_status_history(organization_id, created_at DESC);
CREATE INDEX idx_commission_status_history_carrier_created ON commission_status_history(carrier_id, created_at DESC);

ALTER TABLE commission_status_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin/Ops can view all history" ON commission_status_history
FOR SELECT USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role IN ('ADMIN', 'OPS'))
);

-- We remove the broad org-wide read policy to tighten security.
-- The service layer (CommissionStatusService) acts as the strict enforcement boundary for scoped reads.

COMMIT;
