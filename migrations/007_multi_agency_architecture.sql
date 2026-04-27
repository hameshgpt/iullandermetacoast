-- Phase 1: Create Organizations and Memberships Foundation
-- Note: Operational tables are NOT touched in this phase.

-- 1. Create organizations table
CREATE TABLE public.organizations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    legal_name text,
    org_type text NOT NULL,
    parent_organization_id uuid REFERENCES public.organizations(id),
    owner_user_id uuid REFERENCES public.users(id),
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT organizations_pkey PRIMARY KEY (id),
    CONSTRAINT chk_org_type CHECK (org_type IN ('MASTER_AGENCY', 'DOWNLINE_AGENCY'))
);

-- Organization Indexes
CREATE INDEX idx_organizations_parent ON public.organizations(parent_organization_id);
CREATE INDEX idx_organizations_owner ON public.organizations(owner_user_id);
CREATE INDEX idx_organizations_org_type ON public.organizations(org_type);

-- 2. Create organization_memberships table
CREATE TABLE public.organization_memberships (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL REFERENCES public.organizations(id),
    user_id uuid NOT NULL REFERENCES public.users(id),
    membership_role text NOT NULL,
    reports_to_user_id uuid REFERENCES public.users(id),
    is_primary boolean DEFAULT true NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT organization_memberships_pkey PRIMARY KEY (id),
    CONSTRAINT chk_membership_role CHECK (membership_role IN ('ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER', 'ORG_AGENT'))
);

-- Membership Indexes
CREATE INDEX idx_org_memberships_org_id ON public.organization_memberships(organization_id);
CREATE INDEX idx_org_memberships_user_id ON public.organization_memberships(user_id);
CREATE INDEX idx_org_memberships_reports_to ON public.organization_memberships(reports_to_user_id);

-- Enforce one primary membership per user (when active)
CREATE UNIQUE INDEX idx_org_memberships_one_primary_per_user 
ON public.organization_memberships (user_id) 
WHERE (is_primary = true AND is_active = true);

-- 3. Create the Meta Coast Root Organization
INSERT INTO public.organizations (
    id, 
    name, 
    legal_name, 
    org_type, 
    parent_organization_id, 
    owner_user_id, 
    is_active
) VALUES (
    '00000000-0000-0000-0000-000000000001', -- Fixed UUID for easy referencing or let default generate it? Let's use a predictable one for the root.
    'Meta Coast Financial',
    'Meta Coast Financial LLC',
    'MASTER_AGENCY',
    NULL,
    NULL, -- Owner can be assigned later or left null for the MASTER_AGENCY
    true
) ON CONFLICT DO NOTHING;
