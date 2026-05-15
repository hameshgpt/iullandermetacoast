-- 017_phase13_hardening.sql

-- 1. Index Verification
CREATE INDEX IF NOT EXISTS idx_users_organization_id ON public.users(organization_id);
CREATE INDEX IF NOT EXISTS idx_org_memberships_reports_to ON public.organization_memberships(reports_to_user_id);
CREATE INDEX IF NOT EXISTS idx_org_memberships_user_primary ON public.organization_memberships(user_id) WHERE is_primary = true;

-- 2. Deprecation Comments
COMMENT ON TABLE public.compensation_schedules IS 'DEPRECATED: Phase 13 isolated legacy compensation tables. Retained for rollback safety only.';
COMMENT ON TABLE public.carrier_product_mappings IS 'DEPRECATED: Phase 13 isolated legacy compensation tables. Retained for rollback safety only.';
COMMENT ON COLUMN public.users.manager_id IS 'DEPRECATED: Phase 13 shifted hierarchy logic to organization_memberships tree. Retained for historical/rollback safety only.';

-- 3. Diagnostic Helper View
CREATE OR REPLACE VIEW vw_diagnostic_user_memberships AS
SELECT 
    u.id AS user_id,
    u.first_name,
    u.last_name,
    u.email,
    u.role,
    u.status,
    u.organization_id AS user_org_id,
    om.organization_id AS primary_membership_org_id,
    om.id AS primary_membership_id,
    om.reports_to_user_id,
    mgr.organization_id AS manager_org_id
FROM public.users u
LEFT JOIN public.organization_memberships om ON u.id = om.user_id AND om.is_primary = true AND om.is_active = true
LEFT JOIN public.users mgr ON om.reports_to_user_id = mgr.id;
