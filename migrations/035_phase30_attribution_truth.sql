-- 035_phase30_attribution_truth.sql

CREATE TABLE IF NOT EXISTS public.paid_media_spend_batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_platform TEXT NOT NULL,
    batch_name TEXT NOT NULL,
    imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    imported_by_user_id UUID NULL REFERENCES public.users(id),
    period_start DATE NULL,
    period_end DATE NULL,
    raw_total_spend NUMERIC(12,2) NOT NULL DEFAULT 0,
    allocated_total_spend NUMERIC(12,2) NOT NULL DEFAULT 0,
    unallocated_total_spend NUMERIC(12,2) NOT NULL DEFAULT 0,
    status TEXT NOT NULL CHECK (status IN ('DRAFT','IMPORTED','RECONCILED','PARTIAL','FAILED')),
    notes TEXT NULL
);

CREATE TABLE IF NOT EXISTS public.paid_media_spend_rows (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    batch_id UUID NOT NULL REFERENCES public.paid_media_spend_batches(id) ON DELETE CASCADE,
    source_platform TEXT NOT NULL,
    campaign_name TEXT NULL,
    ad_group_name TEXT NULL,
    ad_name TEXT NULL,
    source_account_name TEXT NULL,
    source_account_id TEXT NULL,
    source_campaign_id TEXT NULL,
    source_ad_group_id TEXT NULL,
    source_ad_id TEXT NULL,
    spend_date DATE NOT NULL,
    spend_amount NUMERIC(12,2) NOT NULL,
    impressions INTEGER NULL,
    clicks INTEGER NULL,
    calls INTEGER NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_pmsr_batch_date ON public.paid_media_spend_rows(batch_id, spend_date);
CREATE INDEX IF NOT EXISTS idx_pmsr_platform_date ON public.paid_media_spend_rows(source_platform, spend_date);
CREATE INDEX IF NOT EXISTS idx_pmsr_campaign_id ON public.paid_media_spend_rows(source_campaign_id);

CREATE TABLE IF NOT EXISTS public.attribution_links (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NULL REFERENCES public.organizations(id),
    agent_id UUID NULL REFERENCES public.users(id),
    lead_id UUID NULL,
    application_id UUID NULL REFERENCES public.applications(id),
    policy_id UUID NULL REFERENCES public.policies(id),
    source_type TEXT NOT NULL CHECK (source_type IN ('CALL','LEAD','APPLICATION','POLICY')),
    attribution_key TEXT NOT NULL,
    source_platform TEXT NULL,
    campaign_name TEXT NULL,
    campaign_id TEXT NULL,
    landing_page TEXT NULL,
    phone_number TEXT NULL,
    first_touch_at TIMESTAMPTZ NULL,
    last_touch_at TIMESTAMPTZ NULL,
    is_canonical BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_attr_app_id ON public.attribution_links(application_id);
CREATE INDEX IF NOT EXISTS idx_attr_policy_id ON public.attribution_links(policy_id);
CREATE INDEX IF NOT EXISTS idx_attr_agent_id ON public.attribution_links(agent_id);
CREATE INDEX IF NOT EXISTS idx_attr_campaign_id ON public.attribution_links(campaign_id);
CREATE INDEX IF NOT EXISTS idx_attr_key ON public.attribution_links(attribution_key);

CREATE TABLE IF NOT EXISTS public.spend_allocations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    spend_row_id UUID NOT NULL REFERENCES public.paid_media_spend_rows(id) ON DELETE CASCADE,
    organization_id UUID NULL REFERENCES public.organizations(id),
    agent_id UUID NULL REFERENCES public.users(id),
    application_id UUID NULL REFERENCES public.applications(id),
    policy_id UUID NULL REFERENCES public.policies(id),
    allocation_basis TEXT NOT NULL CHECK (allocation_basis IN ('DIRECT_MATCH','CAMPAIGN_RULE','PHONE_MATCH','LANDING_PAGE_MATCH','MANUAL','UNALLOCATED')),
    allocated_amount NUMERIC(12,2) NOT NULL,
    allocation_weight NUMERIC(12,6) NOT NULL DEFAULT 1,
    allocated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    allocated_by_user_id UUID NULL REFERENCES public.users(id),
    notes TEXT NULL
);

CREATE INDEX IF NOT EXISTS idx_sa_spend_row_id ON public.spend_allocations(spend_row_id);
CREATE INDEX IF NOT EXISTS idx_sa_agent_id ON public.spend_allocations(agent_id);
CREATE INDEX IF NOT EXISTS idx_sa_org_id ON public.spend_allocations(organization_id);
CREATE INDEX IF NOT EXISTS idx_sa_app_id ON public.spend_allocations(application_id);
CREATE INDEX IF NOT EXISTS idx_sa_policy_id ON public.spend_allocations(policy_id);

-- Legacy backward-compatibility view replacement
DROP TABLE IF EXISTS public.agent_paid_media_facts CASCADE;

CREATE VIEW public.agent_paid_media_facts AS
SELECT 
    sa.id,
    sa.agent_id,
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
