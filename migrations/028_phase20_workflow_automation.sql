-- 1. Automation Rules Table
CREATE TABLE IF NOT EXISTS automation_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NULL REFERENCES organizations(id),
    name TEXT NOT NULL,
    description TEXT NULL,
    trigger_type TEXT CHECK (
        trigger_type IN (
            'APPLICATION_STATUS_CHANGED',
            'TASK_STATUS_CHANGED',
            'TASK_OVERDUE',
            'COMMUNICATION_LOGGED',
            'ENTITY_CREATED',
            'SEQUENCE_STEP_DUE'
        )
    ),
    entity_type TEXT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    priority INTEGER NOT NULL DEFAULT 100,
    conditions JSONB NOT NULL,
    actions JSONB NOT NULL,
    created_by_user_id UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_automation_rules_active_trigger ON automation_rules(organization_id, is_active, trigger_type);
CREATE INDEX IF NOT EXISTS idx_automation_rules_priority ON automation_rules(priority, is_active);

-- 2. Automation Runs Table
CREATE TABLE IF NOT EXISTS automation_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    automation_rule_id UUID NOT NULL REFERENCES automation_rules(id),
    organization_id UUID NULL,
    entity_type TEXT NULL,
    entity_id UUID NULL,
    status TEXT CHECK (
        status IN ('STARTED', 'COMPLETED', 'SKIPPED', 'FAILED')
    ),
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    finished_at TIMESTAMPTZ NULL,
    error_message TEXT NULL,
    dedupe_key TEXT NULL,
    result_payload JSONB NULL
);

CREATE INDEX IF NOT EXISTS idx_automation_runs_rule_started ON automation_runs(automation_rule_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_automation_runs_org_started ON automation_runs(organization_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_automation_runs_entity_started ON automation_runs(entity_type, entity_id, started_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS uq_automation_runs_dedupe ON automation_runs(dedupe_key) WHERE dedupe_key IS NOT NULL;

-- 3. Workflow Sequences Table
CREATE TABLE IF NOT EXISTS workflow_sequences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NULL REFERENCES organizations(id),
    name TEXT NOT NULL,
    sequence_type TEXT CHECK (
        sequence_type IN (
            'LEAD_FOLLOW_UP',
            'UNDERWRITING_FOLLOW_UP',
            'PLACEMENT_FOLLOW_UP',
            'PAYMENT_CONFIRMATION',
            'RECONCILIATION_FOLLOW_UP'
        )
    ),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_by_user_id UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Workflow Sequence Steps Table
CREATE TABLE IF NOT EXISTS workflow_sequence_steps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sequence_id UUID NOT NULL REFERENCES workflow_sequences(id) ON DELETE CASCADE,
    step_order INTEGER NOT NULL,
    delay_minutes INTEGER NOT NULL DEFAULT 0,
    action_type TEXT CHECK (
        action_type IN (
            'CREATE_TASK',
            'LOG_COMMUNICATION_DRAFT',
            'SEND_NOTIFICATION',
            'ESCALATE_TASK',
            'ENROLL_SEQUENCE'
        )
    ),
    action_payload JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_workflow_sequence_step_order UNIQUE(sequence_id, step_order)
);

-- 5. Workflow Sequence Enrollments Table
CREATE TABLE IF NOT EXISTS workflow_sequence_enrollments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sequence_id UUID NOT NULL REFERENCES workflow_sequences(id),
    organization_id UUID NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id UUID NOT NULL,
    current_step_order INTEGER NOT NULL DEFAULT 0,
    status TEXT CHECK (
        status IN ('ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED')
    ),
    next_run_at TIMESTAMPTZ NULL,
    enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ NULL,
    metadata JSONB NULL,
    CONSTRAINT uq_workflow_sequence_enrollment UNIQUE(sequence_id, entity_type, entity_id)
);

CREATE INDEX IF NOT EXISTS idx_workflow_enrollments_active ON workflow_sequence_enrollments(organization_id, status, next_run_at);
CREATE INDEX IF NOT EXISTS idx_workflow_enrollments_entity ON workflow_sequence_enrollments(entity_type, entity_id);
