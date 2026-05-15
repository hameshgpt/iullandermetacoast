-- 1. Communications Table
CREATE TABLE IF NOT EXISTS communications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    created_by_user_id UUID NOT NULL REFERENCES users(id),
    assigned_user_id UUID NULL REFERENCES users(id),
    communication_type TEXT NOT NULL CHECK (
        communication_type IN ('CALL', 'EMAIL', 'SMS', 'NOTE', 'INTERNAL_UPDATE')
    ),
    direction TEXT NOT NULL CHECK (
        direction IN ('OUTBOUND', 'INBOUND', 'INTERNAL')
    ),
    subject TEXT NULL,
    body TEXT NULL,
    summary TEXT NULL,
    outcome TEXT NULL,
    status TEXT NOT NULL CHECK (
        status IN ('DRAFT', 'LOGGED', 'SENT', 'FAILED', 'COMPLETED')
    ),
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    metadata JSONB NULL
);

CREATE INDEX IF NOT EXISTS idx_communications_org_occurred ON communications(organization_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_communications_created_occurred ON communications(created_by_user_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_communications_assigned_occurred ON communications(assigned_user_id, occurred_at DESC);

-- 2. Communication Links Table
CREATE TABLE IF NOT EXISTS communication_links (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    communication_id UUID NOT NULL REFERENCES communications(id) ON DELETE CASCADE,
    linked_entity_type TEXT NOT NULL CHECK (
        linked_entity_type IN ('LEAD', 'CLIENT', 'APPLICATION', 'POLICY', 'TASK', 'ORGANIZATION', 'USER')
    ),
    linked_entity_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_communication_link UNIQUE(communication_id, linked_entity_type, linked_entity_id)
);

CREATE INDEX IF NOT EXISTS idx_comm_links_entity ON communication_links(linked_entity_type, linked_entity_id);
CREATE INDEX IF NOT EXISTS idx_comm_links_comm_id ON communication_links(communication_id);

-- 3. Communication Templates Table
CREATE TABLE IF NOT EXISTS communication_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NULL REFERENCES organizations(id),
    created_by_user_id UUID NOT NULL REFERENCES users(id),
    template_type TEXT NOT NULL CHECK (
        template_type IN ('EMAIL', 'SMS', 'NOTE', 'CALL_SCRIPT')
    ),
    name TEXT NOT NULL,
    subject_template TEXT NULL,
    body_template TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    is_global BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_comm_templates_org ON communication_templates(organization_id, template_type, is_active);
CREATE INDEX IF NOT EXISTS idx_comm_templates_global ON communication_templates(is_global, template_type);
