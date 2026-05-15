-- Migration 024: Phase 17.1 Task Scale Hardening

-- 1. Active Task DB-Level Duplicate Protection
-- Prevents two identical SLA tasks from being spawned concurrently.
CREATE UNIQUE INDEX IF NOT EXISTS idx_tasks_active_unique 
ON tasks(organization_id, task_type, related_entity_type, related_entity_id) 
WHERE status IN ('OPEN', 'IN_PROGRESS', 'OVERDUE', 'ESCALATED') 
  AND related_entity_type IS NOT NULL 
  AND related_entity_id IS NOT NULL;

-- 2. Partial Active-Task Index
-- Speeds up SLA sweeping and dashboard active queues.
CREATE INDEX IF NOT EXISTS idx_tasks_active_partial 
ON tasks(organization_id, status, due_at) 
WHERE status IN ('OPEN', 'IN_PROGRESS', 'OVERDUE', 'ESCALATED');

-- 3. Organizational Visibility Indexes
CREATE INDEX IF NOT EXISTS idx_tasks_org_assignee_status_due ON tasks(organization_id, assigned_user_id, status, due_at);
CREATE INDEX IF NOT EXISTS idx_tasks_org_priority_status_due ON tasks(organization_id, priority, status, due_at);
CREATE INDEX IF NOT EXISTS idx_tasks_org_created_desc ON tasks(organization_id, created_at DESC);

-- 4. Entity Lookup Index
CREATE INDEX IF NOT EXISTS idx_tasks_entity ON tasks(related_entity_type, related_entity_id);

-- 5. Assignment/Reassignment Indexes
CREATE INDEX IF NOT EXISTS idx_tasks_assignee_active ON tasks(assigned_user_id, status, due_at);
CREATE INDEX IF NOT EXISTS idx_tasks_assignee_created ON tasks(assigned_user_id, created_at DESC);

-- 6. Task Event Ordering Indexes (Audit)
CREATE INDEX IF NOT EXISTS idx_task_events_task_created ON task_events(task_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_task_events_actor_created ON task_events(actor_user_id, created_at DESC);
