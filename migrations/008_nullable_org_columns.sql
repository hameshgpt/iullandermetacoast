-- Phase 2: Add nullable organization_id columns

ALTER TABLE public.users ADD COLUMN organization_id uuid REFERENCES public.organizations(id);
ALTER TABLE public.leads ADD COLUMN organization_id uuid REFERENCES public.organizations(id);
ALTER TABLE public.clients ADD COLUMN organization_id uuid REFERENCES public.organizations(id);
ALTER TABLE public.applications ADD COLUMN organization_id uuid REFERENCES public.organizations(id);
ALTER TABLE public.policies ADD COLUMN organization_id uuid REFERENCES public.organizations(id);
ALTER TABLE public.policy_commissions ADD COLUMN organization_id uuid REFERENCES public.organizations(id);
ALTER TABLE public.agent_paid_media_facts ADD COLUMN organization_id uuid REFERENCES public.organizations(id);
ALTER TABLE public.agent_paid_media_intelligence ADD COLUMN organization_id uuid REFERENCES public.organizations(id);

-- Optional: Create indexes on the new columns for performance
CREATE INDEX idx_users_org_id ON public.users(organization_id);
CREATE INDEX idx_leads_org_id ON public.leads(organization_id);
CREATE INDEX idx_clients_org_id ON public.clients(organization_id);
CREATE INDEX idx_applications_org_id ON public.applications(organization_id);
CREATE INDEX idx_policies_org_id ON public.policies(organization_id);
CREATE INDEX idx_policy_commissions_org_id ON public.policy_commissions(organization_id);
CREATE INDEX idx_agent_paid_media_facts_org_id ON public.agent_paid_media_facts(organization_id);
CREATE INDEX idx_agent_paid_media_intel_org_id ON public.agent_paid_media_intelligence(organization_id);
