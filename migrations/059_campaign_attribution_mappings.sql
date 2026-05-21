CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE carrier_did_inventory (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    carrier_id UUID REFERENCES carriers(id) ON DELETE SET NULL,
    carrier_name VARCHAR NOT NULL,
    did_number VARCHAR NOT NULL,
    did_number_normalized VARCHAR NOT NULL,
    did_number_e164 VARCHAR NOT NULL,
    did_label VARCHAR NOT NULL,
    landing_url VARCHAR,
    landing_domain VARCHAR,
    landing_path VARCHAR,
    is_active BOOLEAN NOT NULL DEFAULT true,
    effective_start_date DATE NOT NULL DEFAULT CURRENT_DATE,
    effective_end_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    EXCLUDE USING gist (
        did_number_normalized WITH =,
        daterange(effective_start_date, COALESCE(effective_end_date, 'infinity'), '[)') WITH &&
    ) WHERE (is_active = true)
);

CREATE INDEX idx_carrier_did_normalized ON carrier_did_inventory (did_number_normalized);

CREATE TABLE paid_media_campaign_mappings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    google_customer_id VARCHAR NOT NULL,
    campaign_id VARCHAR NOT NULL,
    campaign_name VARCHAR NOT NULL,
    ad_group_id VARCHAR,
    ad_group_name VARCHAR,
    did_number VARCHAR,
    did_label VARCHAR,
    carrier VARCHAR,
    carrier_id UUID REFERENCES carriers(id) ON DELETE SET NULL,
    source VARCHAR,
    agent_id UUID REFERENCES users(id) ON DELETE SET NULL,
    organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
    allocation_mode VARCHAR NOT NULL CHECK (allocation_mode IN ('DIRECT_AGENT', 'DIRECT_ORG', 'UNALLOCATED', 'SHARED_POOL')),
    status VARCHAR NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ENDED', 'NEEDS_INFO')),
    mapping_match_type VARCHAR,
    mapping_confidence VARCHAR,
    mapping_notes TEXT,
    effective_start_date DATE NOT NULL DEFAULT CURRENT_DATE,
    effective_end_date DATE,
    created_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    EXCLUDE USING gist (
        google_customer_id WITH =,
        campaign_id WITH =,
        COALESCE(ad_group_id, '') WITH =,
        daterange(effective_start_date, COALESCE(effective_end_date, 'infinity'), '[)') WITH &&
    ) WHERE (status = 'ACTIVE')
);

CREATE INDEX idx_paid_media_mappings_campaign ON paid_media_campaign_mappings(campaign_id);
CREATE INDEX idx_paid_media_mappings_ad_group ON paid_media_campaign_mappings(ad_group_id);
CREATE INDEX idx_paid_media_mappings_did ON paid_media_campaign_mappings(did_number);
