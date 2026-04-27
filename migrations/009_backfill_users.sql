-- Phase 3: Backfill users and memberships

-- 1. Backfill organization_id for all existing users to Meta Coast root org
UPDATE public.users 
SET organization_id = '00000000-0000-0000-0000-000000000001'
WHERE organization_id IS NULL;

-- 2. Create organization_memberships for all existing users
INSERT INTO public.organization_memberships (
    organization_id,
    user_id,
    membership_role,
    reports_to_user_id,
    is_primary,
    is_active
)
SELECT 
    '00000000-0000-0000-0000-000000000001',
    id,
    CASE 
        WHEN role IN ('ADMIN', 'OPS') THEN 'ORG_ADMIN'
        WHEN role = 'MANAGER' THEN 'ORG_MANAGER'
        WHEN role IN ('AGENT', 'RECRUITER') THEN 'ORG_AGENT'
        ELSE 'ORG_AGENT'
    END,
    manager_id,
    true,
    true
FROM public.users
ON CONFLICT DO NOTHING;
