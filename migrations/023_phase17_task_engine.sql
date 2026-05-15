-- 1. Drop existing legacy tasks table and types if they exist
DROP TABLE IF EXISTS tasks CASCADE;

-- 2. Create Tasks table
CREATE TABLE IF NOT EXISTS tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    assigned_user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    assigned_role_hint TEXT NULL,
    created_by_user_id UUID NULL REFERENCES users(id),
    source TEXT NOT NULL CHECK (source IN ('MANUAL', 'AUTO_SCAN', 'WORKFLOW_TRIGGER')),
    task_type TEXT NOT NULL CHECK (task_type IN (
        'CASE_FOLLOW_UP', 'REQUIREMENT_CHASE', 'UNDERWRITING_REVIEW', 
        'PLACEMENT_CONFIRMATION', 'PAYMENT_CONFIRMATION', 'RECONCILIATION_REVIEW', 
        'DISCREPANCY_RESOLUTION', 'FINANCIAL_CLOSE', 'STATEMENT_REVIEW', 'AGENCY_ADMIN_ACTION'
    )),
    status TEXT NOT NULL CHECK (status IN ('OPEN', 'IN_PROGRESS', 'COMPLETED', 'DISMISSED', 'OVERDUE', 'ESCALATED')),
    priority TEXT NOT NULL CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    due_at TIMESTAMPTZ NULL,
    completed_at TIMESTAMPTZ NULL,
    escalated_at TIMESTAMPTZ NULL,
    dismissed_at TIMESTAMPTZ NULL,
    related_entity_type TEXT NULL,
    related_entity_id UUID NULL,
    title TEXT NOT NULL,
    description TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for speedy deduplication and queue queries
CREATE INDEX idx_tasks_dedupe ON tasks(organization_id, task_type, related_entity_type, related_entity_id) WHERE status IN ('OPEN', 'IN_PROGRESS', 'ESCALATED', 'OVERDUE');
CREATE INDEX idx_tasks_org_status ON tasks(organization_id, status);
CREATE INDEX idx_tasks_assignee ON tasks(assigned_user_id) WHERE assigned_user_id IS NOT NULL;

-- 2. Create Task Events table for audit
CREATE TABLE IF NOT EXISTS task_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    actor_user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    event_type TEXT NOT NULL CHECK (event_type IN ('CREATED', 'ASSIGNED', 'REASSIGNED', 'COMPLETED', 'REOPENED', 'ESCALATED', 'DISMISSED', 'UPDATED')),
    payload JSONB NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_task_events_task_id ON task_events(task_id);
