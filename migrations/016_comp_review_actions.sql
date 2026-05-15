-- Migration 016: Compensation Review Queue and Actions Schema

ALTER TABLE public.policy_commissions ADD COLUMN review_reason text;

CREATE TABLE public.compensation_review_actions (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    policy_commission_id uuid NOT NULL REFERENCES public.policy_commissions(id),
    policy_id uuid REFERENCES public.policies(id),
    organization_id uuid NOT NULL REFERENCES public.organizations(id),
    review_reason text,
    action_type text NOT NULL CHECK (action_type IN ('RECALCULATED', 'DISMISSED')),
    resolution_status text NOT NULL CHECK (resolution_status IN ('CALCULATED', 'NEEDS_REVIEW', 'UNKNOWN', 'ERROR')),
    actor_user_id uuid NOT NULL REFERENCES public.users(id),
    note text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

-- Operational indexes for Queue performance
CREATE INDEX idx_policy_commissions_review_queue 
ON public.policy_commissions(comp_status, review_reason, organization_id, updated_at);

-- Indexes for audit/history performance
CREATE INDEX idx_comp_review_actions_commission 
ON public.compensation_review_actions(policy_commission_id, created_at);

CREATE INDEX idx_comp_review_actions_org 
ON public.compensation_review_actions(organization_id, created_at);
