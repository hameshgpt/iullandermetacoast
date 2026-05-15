BEGIN;

-- 1. Extend policies with retention fields
ALTER TABLE policies
ADD COLUMN retention_status TEXT NULL,
ADD COLUMN retention_status_updated_at TIMESTAMPTZ NULL,
ADD COLUMN issue_date DATE NULL,
ADD COLUMN paid_to_date DATE NULL,
ADD COLUMN lapse_date DATE NULL,
ADD COLUMN cancel_date DATE NULL,
ADD COLUMN reinstatement_date DATE NULL,
ADD COLUMN status_reason_code TEXT NULL;

-- 2. Create policy_status_history ledger
CREATE TABLE policy_status_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    policy_id UUID NOT NULL REFERENCES policies(id) ON DELETE CASCADE,
    application_id UUID NULL REFERENCES applications(id),
    carrier_id UUID NULL REFERENCES carriers(id),
    agent_id UUID NULL REFERENCES users(id),

    previous_status TEXT NULL,
    new_status TEXT NOT NULL,
    status_reason_code TEXT NULL,
    status_note TEXT NULL,

    effective_at TIMESTAMPTZ NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    recorded_by_user_id UUID NULL REFERENCES users(id),

    source_type TEXT NOT NULL CHECK (source_type IN (
        'MANUAL',
        'CARRIER_UPDATE',
        'COMMISSION_STATUS',
        'SYSTEM_RECOMPUTE'
    )),
    source_reference_type TEXT NULL,
    source_reference_id UUID NULL
);

-- 3. Create chronologically optimized indexes for cohort / reporting queries
CREATE INDEX idx_policy_status_history_policy_eff ON policy_status_history(policy_id, effective_at DESC);
CREATE INDEX idx_policy_status_history_org_eff ON policy_status_history(organization_id, effective_at DESC);
CREATE INDEX idx_policy_status_history_agent_eff ON policy_status_history(agent_id, effective_at DESC);
CREATE INDEX idx_policy_status_history_carrier_eff ON policy_status_history(carrier_id, effective_at DESC);

-- Note: ORG_OWNER, ORG_MANAGER, ORG_AGENT reads will be bounded via the Service layer

COMMIT;
