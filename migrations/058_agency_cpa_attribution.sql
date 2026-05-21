-- Migration 058: Agency CPA Attribution Schema Hardening
-- Adds organization_id to the agent_paid_media_facts view and ensures indexes exist.

-- 1. Update the agent_paid_media_facts view to include organization_id
DROP VIEW IF EXISTS public.agent_paid_media_facts;

CREATE VIEW public.agent_paid_media_facts AS
SELECT 
    sa.id,
    sa.agent_id,
    sa.organization_id,
    'UNSPECIFIED' as google_customer_id,
    COALESCE(sr.source_campaign_id, 'UNSPECIFIED') as campaign_id,
    sr.campaign_name,
    COALESCE(sr.source_ad_group_id, 'UNSPECIFIED') as ad_group_id,
    sr.ad_group_name,
    'UNSPECIFIED' as keyword_id,
    sa.allocated_amount as spend_attributed,
    sr.calls as calls_attributed,
    0 as qualified_calls_attributed,
    0 as leads_attributed,
    0 as sold_deals_attributed,
    sr.spend_date as attribution_date,
    sa.allocated_at as created_at,
    sa.allocated_at as updated_at,
    NULL as did_number,
    NULL as did_label
FROM public.spend_allocations sa
JOIN public.paid_media_spend_rows sr ON sa.spend_row_id = sr.id;

-- 2. Add explicit indexes for agent_paid_media_intelligence (which is a table)
CREATE INDEX IF NOT EXISTS idx_agent_paid_media_intel_org_date 
    ON public.agent_paid_media_intelligence(organization_id, attribution_date);

CREATE INDEX IF NOT EXISTS idx_agent_paid_media_intel_org_agent_date 
    ON public.agent_paid_media_intelligence(organization_id, agent_id, attribution_date);

CREATE INDEX IF NOT EXISTS idx_agent_paid_media_intel_campaign_date 
    ON public.agent_paid_media_intelligence(campaign_id, attribution_date);

CREATE INDEX IF NOT EXISTS idx_agent_paid_media_intel_agent_date 
    ON public.agent_paid_media_intelligence(agent_id, attribution_date);

-- Note: Because agent_paid_media_facts is a VIEW over spend_allocations and paid_media_spend_rows,
-- we cannot create indexes directly on it. We must ensure the underlying tables are indexed.
CREATE INDEX IF NOT EXISTS idx_spend_allocations_org_id ON public.spend_allocations(organization_id);
CREATE INDEX IF NOT EXISTS idx_spend_allocations_agent_id ON public.spend_allocations(agent_id);
