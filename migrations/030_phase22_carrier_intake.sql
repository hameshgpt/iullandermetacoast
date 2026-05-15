-- Migration 030: Phase 22 Carrier Intake

-- 1. Create carrier_update_events
CREATE TABLE carrier_update_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    application_id UUID NOT NULL REFERENCES applications(id),
    policy_id UUID NULL REFERENCES policies(id),
    carrier_id UUID NULL,
    carrier_name TEXT NULL,
    source_type TEXT NOT NULL CHECK (source_type IN (
        'PORTAL', 'EMAIL', 'PHONE', 'PDF', 'INTERNAL_NOTE', 'OTHER'
    )),
    source_reference TEXT NULL,
    normalized_event_type TEXT NOT NULL CHECK (normalized_event_type IN (
        'STATUS_CHANGE', 'REQUIREMENT_ADDED', 'REQUIREMENT_RECEIVED', 
        'REQUIREMENT_WAIVED', 'POLICY_ISSUED', 'POLICY_PLACED', 
        'NOTE_ADDED', 'OTHER'
    )),
    raw_status_text TEXT NULL,
    normalized_status TEXT NULL CHECK (normalized_status IN (
        'SUBMITTED', 'IN_UNDERWRITING', 'PENDING_REQUIREMENT', 
        'APPROVED', 'ISSUED', 'PLACED', 'CLOSED'
    )),
    summary TEXT NOT NULL,
    details TEXT NULL,
    effective_at TIMESTAMPTZ NULL,
    entered_by_user_id UUID NOT NULL REFERENCES users(id),
    applied_state TEXT NOT NULL DEFAULT 'PENDING' CHECK (applied_state IN (
        'PENDING', 'APPLIED', 'DISMISSED'
    )),
    applied_at TIMESTAMPTZ NULL,
    applied_by_user_id UUID NULL REFERENCES users(id),
    apply_note TEXT NULL,
    metadata JSONB NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_carrier_update_events_org ON carrier_update_events(organization_id, created_at DESC);
CREATE INDEX idx_carrier_update_events_app ON carrier_update_events(application_id, created_at DESC);
CREATE INDEX idx_carrier_update_events_state ON carrier_update_events(applied_state, created_at DESC);
CREATE INDEX idx_carrier_update_events_type ON carrier_update_events(normalized_event_type, created_at DESC);

-- 2. Create carrier_case_requirements
CREATE TABLE carrier_case_requirements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    application_id UUID NOT NULL REFERENCES applications(id),
    carrier_update_event_id UUID NULL REFERENCES carrier_update_events(id),
    requirement_type TEXT NOT NULL CHECK (requirement_type IN (
        'APS', 'LABS', 'MIB', 'SIGNATURE', 'ID_CHECK', 'BANKING', 
        'DELIVERY_RECEIPT', 'REPLACEMENT_FORM', 'OTHER'
    )),
    title TEXT NOT NULL,
    description TEXT NULL,
    status TEXT NOT NULL CHECK (status IN (
        'OPEN', 'RECEIVED', 'WAIVED', 'SATISFIED', 'CANCELLED'
    )),
    requested_at TIMESTAMPTZ NULL,
    received_at TIMESTAMPTZ NULL,
    resolved_at TIMESTAMPTZ NULL,
    created_by_user_id UUID NOT NULL REFERENCES users(id),
    updated_by_user_id UUID NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_carrier_case_req_org ON carrier_case_requirements(organization_id, status, created_at DESC);
CREATE INDEX idx_carrier_case_req_app ON carrier_case_requirements(application_id, status, created_at DESC);
CREATE INDEX idx_carrier_case_req_event ON carrier_case_requirements(carrier_update_event_id);

-- 3. Alter applications table
ALTER TABLE applications 
ADD COLUMN IF NOT EXISTS carrier_status_normalized TEXT NULL,
ADD COLUMN IF NOT EXISTS last_carrier_update_at TIMESTAMPTZ NULL,
ADD COLUMN IF NOT EXISTS last_carrier_update_event_id UUID NULL REFERENCES carrier_update_events(id),
ADD COLUMN IF NOT EXISTS last_carrier_summary TEXT NULL,
ADD COLUMN IF NOT EXISTS needs_agent_action BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS needs_ops_action BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_applications_carrier_status ON applications(organization_id, carrier_status_normalized, last_carrier_update_at DESC);
CREATE INDEX IF NOT EXISTS idx_applications_agent_action ON applications(organization_id, needs_agent_action, last_carrier_update_at DESC);

-- 4. Update document_links constraint safely
DO $$ 
DECLARE
    constraint_name TEXT;
BEGIN
    SELECT conname INTO constraint_name
    FROM pg_constraint
    WHERE conrelid = 'document_links'::regclass AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%linked_entity_type%';

    IF constraint_name IS NOT NULL THEN
        EXECUTE 'ALTER TABLE document_links DROP CONSTRAINT ' || constraint_name;
    END IF;
END $$;

ALTER TABLE document_links ADD CONSTRAINT document_links_linked_entity_type_check CHECK (linked_entity_type IN (
    'APPLICATION',
    'POLICY',
    'POLICY_COMMISSION',
    'PRODUCER_STATEMENT',
    'AGENCY_STATEMENT',
    'TASK',
    'ORGANIZATION',
    'USER',
    'COMMUNICATION',
    'CARRIER_UPDATE_EVENT',
    'CARRIER_CASE_REQUIREMENT'
));
