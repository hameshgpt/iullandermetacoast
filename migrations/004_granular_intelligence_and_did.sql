-- Step 1: Extend the stable operational feed table with DID tracking fields
ALTER TABLE public.agent_paid_media_facts 
    ADD COLUMN did_number character varying(50),
    ADD COLUMN did_label character varying(255);

-- Step 2: Create the granular intelligence table for keyword-level performance
CREATE TABLE public.agent_paid_media_intelligence (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    agent_id uuid NOT NULL,
    google_customer_id character varying(255) DEFAULT 'UNSPECIFIED',
    campaign_id character varying(255) DEFAULT 'UNSPECIFIED',
    campaign_name character varying(255),
    ad_group_id character varying(255) DEFAULT 'UNSPECIFIED',
    ad_group_name character varying(255),
    keyword_id character varying(255) NOT NULL,
    keyword_text character varying(255),
    spend_attributed numeric(12,2) DEFAULT 0,
    calls_attributed integer DEFAULT 0,
    qualified_calls_attributed integer DEFAULT 0,
    leads_attributed integer DEFAULT 0,
    sold_deals_attributed integer DEFAULT 0,
    did_number character varying(50),
    did_label character varying(255),
    attribution_date date NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

ALTER TABLE ONLY public.agent_paid_media_intelligence FORCE ROW LEVEL SECURITY;

ALTER TABLE ONLY public.agent_paid_media_intelligence
    ADD CONSTRAINT agent_paid_media_intelligence_grain_key UNIQUE (agent_id, attribution_date, google_customer_id, campaign_id, ad_group_id, keyword_id);

-- Add trigger for updated_at
CREATE TRIGGER update_agent_paid_media_intelligence_updated_at
    BEFORE UPDATE ON public.agent_paid_media_intelligence
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

-- Add practical indexes for querying
CREATE INDEX idx_agent_paid_media_intelligence_agent_date ON public.agent_paid_media_intelligence(agent_id, attribution_date);
CREATE INDEX idx_agent_paid_media_intelligence_keyword ON public.agent_paid_media_intelligence(keyword_id);
CREATE INDEX idx_agent_paid_media_intelligence_did ON public.agent_paid_media_intelligence(did_number);

-- Add Foreign Key constraint for agent_id
ALTER TABLE ONLY public.agent_paid_media_intelligence
    ADD CONSTRAINT agent_paid_media_intelligence_agent_id_fkey FOREIGN KEY (agent_id) REFERENCES public.users(id) ON DELETE CASCADE;
