-- Migration 059: Call Attribution Facts View Update
-- Ensures that call_spend_allocations are used for agent-level metrics
-- and spend_allocations handles remaining company spend without double counting.

DROP VIEW IF EXISTS public.agent_paid_media_facts;

CREATE VIEW public.agent_paid_media_facts AS
WITH call_allocations AS (
    SELECT 
        csa.id,
        csa.agent_id,
        csa.organization_id,
        'UNSPECIFIED' as google_customer_id,
        pcm.campaign_id,
        pcm.campaign_name,
        'UNSPECIFIED' as ad_group_id,
        'UNSPECIFIED' as ad_group_name,
        'UNSPECIFIED' as keyword_id,
        csa.allocated_spend as spend_attributed,
        1 as calls_attributed,
        (CASE WHEN cf.is_qualified_call THEN 1 ELSE 0 END) as qualified_calls_attributed,
        0 as leads_attributed,
        0 as sold_deals_attributed,
        csa.spend_date as attribution_date,
        csa.created_at as created_at,
        csa.created_at as updated_at,
        cf.to_did_normalized as did_number,
        cf.did_label as did_label,
        csa.carrier_id
    FROM public.call_spend_allocations csa
    JOIN public.call_facts cf ON csa.call_fact_id = cf.id
    LEFT JOIN public.paid_media_campaign_mappings pcm ON csa.paid_media_campaign_mapping_id = pcm.id
),
carrier_daily_pools AS (
    SELECT 
        pcm.carrier_id,
        sr.spend_date,
        SUM(sa.allocated_amount) as total_company_spend,
        COALESCE((SELECT SUM(csa.allocated_spend) FROM call_spend_allocations csa WHERE csa.carrier_id = pcm.carrier_id AND csa.spend_date = sr.spend_date), 0) as total_call_spend
    FROM spend_allocations sa
    JOIN paid_media_spend_rows sr ON sa.spend_row_id = sr.id
    JOIN paid_media_campaign_mappings pcm ON 
        (sr.source_campaign_id = pcm.campaign_id AND pcm.campaign_id IS NOT NULL AND pcm.campaign_id != 'UNSPECIFIED')
        OR (sr.campaign_name = pcm.campaign_name AND pcm.campaign_name IS NOT NULL)
    WHERE sa.allocation_basis = 'DIRECT_MATCH' AND pcm.status = 'ACTIVE'
    GROUP BY pcm.carrier_id, sr.spend_date
),
company_residual_allocations AS (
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
        -- Subtract the proportion of call spend from this row
        (sa.allocated_amount * 
            (CASE WHEN p.total_company_spend > 0 
                  THEN (p.total_company_spend - p.total_call_spend) / p.total_company_spend 
                  ELSE 1 END)
        ) as spend_attributed,
        0 as calls_attributed,
        0 as qualified_calls_attributed,
        0 as leads_attributed,
        0 as sold_deals_attributed,
        sr.spend_date as attribution_date,
        sa.allocated_at as created_at,
        sa.allocated_at as updated_at,
        NULL as did_number,
        NULL as did_label
    FROM public.spend_allocations sa
    JOIN public.paid_media_spend_rows sr ON sa.spend_row_id = sr.id
    LEFT JOIN public.paid_media_campaign_mappings pcm ON 
        (sr.source_campaign_id = pcm.campaign_id AND pcm.campaign_id IS NOT NULL AND pcm.campaign_id != 'UNSPECIFIED')
        OR (sr.campaign_name = pcm.campaign_name AND pcm.campaign_name IS NOT NULL)
    LEFT JOIN carrier_daily_pools p ON p.carrier_id = pcm.carrier_id AND p.spend_date = sr.spend_date
    WHERE sa.allocation_basis = 'DIRECT_MATCH' 
)
SELECT id, agent_id, organization_id, google_customer_id, campaign_id, campaign_name, ad_group_id, ad_group_name, keyword_id, spend_attributed, calls_attributed, qualified_calls_attributed, leads_attributed, sold_deals_attributed, attribution_date, created_at, updated_at, did_number, did_label
FROM call_allocations
UNION ALL
SELECT id, agent_id, organization_id, google_customer_id, campaign_id, campaign_name, ad_group_id, ad_group_name, keyword_id, spend_attributed, calls_attributed, qualified_calls_attributed, leads_attributed, sold_deals_attributed, attribution_date, created_at, updated_at, did_number, did_label
FROM company_residual_allocations;

