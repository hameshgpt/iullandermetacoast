-- Phase 4: Backfill operational data

-- Since all existing users were mapped to the Meta Coast root org in Phase 3, 
-- all existing operational data inherently belongs to the Meta Coast root org.

UPDATE public.leads 
SET organization_id = '00000000-0000-0000-0000-000000000001' 
WHERE organization_id IS NULL;

UPDATE public.clients 
SET organization_id = '00000000-0000-0000-0000-000000000001' 
WHERE organization_id IS NULL;

UPDATE public.applications 
SET organization_id = '00000000-0000-0000-0000-000000000001' 
WHERE organization_id IS NULL;

UPDATE public.policies 
SET organization_id = '00000000-0000-0000-0000-000000000001' 
WHERE organization_id IS NULL;

UPDATE public.policy_commissions 
SET organization_id = '00000000-0000-0000-0000-000000000001' 
WHERE organization_id IS NULL;

UPDATE public.agent_paid_media_facts 
SET organization_id = '00000000-0000-0000-0000-000000000001' 
WHERE organization_id IS NULL;

UPDATE public.agent_paid_media_intelligence 
SET organization_id = '00000000-0000-0000-0000-000000000001' 
WHERE organization_id IS NULL;
