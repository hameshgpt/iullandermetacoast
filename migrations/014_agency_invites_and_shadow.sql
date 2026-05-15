-- Migration 014: Agency Invites & Shadow Logs
BEGIN;

CREATE TYPE invite_status AS ENUM ('PENDING', 'ACCEPTED', 'EXPIRED', 'REVOKED');

CREATE TABLE public.agency_invites (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    organization_id uuid NOT NULL REFERENCES public.organizations(id),
    email text NOT NULL,
    first_name text NOT NULL,
    last_name text NOT NULL,
    invited_role text NOT NULL CHECK (invited_role IN ('ORG_MANAGER', 'ORG_AGENT')),
    invited_by_user_id uuid NOT NULL REFERENCES public.users(id),
    reports_to_user_id uuid REFERENCES public.users(id),
    invite_token_hash text NOT NULL UNIQUE,
    status invite_status DEFAULT 'PENDING' NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    accepted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX idx_agency_invites_org ON public.agency_invites(organization_id);
CREATE INDEX idx_agency_invites_token ON public.agency_invites(invite_token_hash);

-- Unique index to prevent multiple active PENDING invites for the same person/role
CREATE UNIQUE INDEX idx_agency_invites_unique_pending 
ON public.agency_invites(organization_id, lower(email), invited_role) 
WHERE status = 'PENDING';

-- Phase 10B Shadow Log table
CREATE TABLE public.compensation_shadow_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    policy_id uuid NOT NULL REFERENCES public.policies(id),
    organization_id uuid NOT NULL REFERENCES public.organizations(id),
    agent_id uuid NOT NULL REFERENCES public.users(id),
    legacy_output jsonb NOT NULL,
    org_output jsonb NOT NULL,
    diff_type text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

-- Phase 10C Snapshot Fields
ALTER TABLE public.policy_commissions ADD COLUMN organization_contract_id uuid REFERENCES public.organization_contracts(id);
ALTER TABLE public.policy_commissions ADD COLUMN organization_user_comp_rule_id uuid REFERENCES public.organization_user_comp_rules(id);
ALTER TABLE public.policy_commissions ADD COLUMN snapshot_top_contract_percent numeric(8,4);
ALTER TABLE public.policy_commissions ADD COLUMN snapshot_allowed_agency_retention_percent numeric(8,4);
ALTER TABLE public.policy_commissions ADD COLUMN snapshot_payout_percent numeric(8,4);
ALTER TABLE public.policy_commissions ADD COLUMN snapshot_contract_assignment_type text;
ALTER TABLE public.policy_commissions ADD COLUMN snapshot_payout_role text;
ALTER TABLE public.policy_commissions ADD COLUMN calc_version text;

COMMIT;
