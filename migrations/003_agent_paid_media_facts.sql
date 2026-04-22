-- 003_agent_paid_media_facts.sql
-- Description: Creates the agent_paid_media_facts table for Google Ads integration and CPA tracking.

CREATE TABLE IF NOT EXISTS public.agent_paid_media_facts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    agent_id uuid NOT NULL,
    google_customer_id character varying(255) DEFAULT 'UNSPECIFIED',
    campaign_id character varying(255) DEFAULT 'UNSPECIFIED',
    campaign_name character varying(255),
    ad_group_id character varying(255) DEFAULT 'UNSPECIFIED',
    ad_group_name character varying(255),
    keyword_id character varying(255) DEFAULT 'UNSPECIFIED',
    spend_attributed numeric(12,2) DEFAULT 0,
    calls_attributed integer DEFAULT 0,
    qualified_calls_attributed integer DEFAULT 0,
    leads_attributed integer DEFAULT 0,
    sold_deals_attributed integer DEFAULT 0,
    attribution_date date NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

ALTER TABLE public.agent_paid_media_facts ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'agent_paid_media_facts_grain_key'
    ) THEN
        ALTER TABLE public.agent_paid_media_facts
            ADD CONSTRAINT agent_paid_media_facts_grain_key UNIQUE (agent_id, attribution_date, google_customer_id, campaign_id, ad_group_id, keyword_id);
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'agent_paid_media_facts_pkey'
    ) THEN
        ALTER TABLE public.agent_paid_media_facts
            ADD CONSTRAINT agent_paid_media_facts_pkey PRIMARY KEY (id);
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'agent_paid_media_facts_agent_id_fkey'
    ) THEN
        ALTER TABLE public.agent_paid_media_facts
            ADD CONSTRAINT agent_paid_media_facts_agent_id_fkey FOREIGN KEY (agent_id) REFERENCES public.users(id);
    END IF;
END $$;
