BEGIN;

-- 1. Create digest_delivery_log
CREATE TABLE IF NOT EXISTS digest_delivery_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    digest_date DATE NOT NULL,
    digest_type TEXT NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id),
    organization_id UUID REFERENCES organizations(id),
    delivery_channel TEXT NOT NULL, -- 'IN_APP', 'EMAIL'
    status TEXT NOT NULL, -- 'PENDING', 'SENT', 'FAILED'
    error_message TEXT,
    sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Note: We use COALESCE for organization_id to ensure NULLs are treated as distinct values for uniqueness 
-- in older PG versions, or we can use NULLS NOT DISTINCT in PG 15+. 
-- Using COALESCE for broader compatibility:
CREATE UNIQUE INDEX IF NOT EXISTS idx_digest_delivery_log_uniq ON digest_delivery_log(
    digest_date, 
    digest_type, 
    user_id, 
    COALESCE(organization_id, '00000000-0000-0000-0000-000000000000'), 
    delivery_channel
);

-- 2. Notification Indexes
CREATE INDEX IF NOT EXISTS idx_system_notifications_user_id_created_at ON system_notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_system_notifications_user_read ON system_notifications(user_id, is_read, created_at DESC);

-- 3. Review Queue Partial Index
CREATE INDEX IF NOT EXISTS idx_policy_commissions_needs_review ON policy_commissions(created_at) WHERE comp_status = 'NEEDS_REVIEW';

-- 4. Org-Aware Query Indexes
CREATE INDEX IF NOT EXISTS idx_applications_org_sub_date ON applications(organization_id, submission_date);
CREATE INDEX IF NOT EXISTS idx_applications_agent_sub_date ON applications(agent_id, submission_date);
CREATE INDEX IF NOT EXISTS idx_policy_commissions_org_created ON policy_commissions(organization_id, created_at);

-- Add if the tables exist
DO $$
BEGIN
    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'agent_paid_media_facts') THEN
        CREATE INDEX IF NOT EXISTS idx_apm_facts_org_attr ON agent_paid_media_facts(organization_id, attribution_date);
    END IF;
    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'agent_paid_media_intelligence') THEN
        CREATE INDEX IF NOT EXISTS idx_apm_intel_org_attr ON agent_paid_media_intelligence(organization_id, attribution_date);
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_users_org_status_role ON users(organization_id, status, role);
CREATE INDEX IF NOT EXISTS idx_org_memberships_org_user ON organization_memberships(organization_id, user_id);
CREATE INDEX IF NOT EXISTS idx_org_memberships_reports_to ON organization_memberships(reports_to_user_id);

-- 5. System Events Hardening
CREATE INDEX IF NOT EXISTS idx_system_events_type_created ON system_events(event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_digest_delivery_log_user_date ON digest_delivery_log(user_id, digest_date DESC);

COMMIT;
