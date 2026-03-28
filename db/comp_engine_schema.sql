-- Compensation Engine Database Migrations

-- 1. Extend Users with Contract Level
ALTER TABLE users ADD COLUMN IF NOT EXISTS contract_level NUMERIC DEFAULT 100;

-- 2. Extend Applications with Normalized Enums
DO $$ BEGIN
    CREATE TYPE product_variant_enum AS ENUM ('STANDARD', 'GRADED', 'GUARANTEED_ISSUE');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

ALTER TABLE applications ADD COLUMN IF NOT EXISTS term_years INT;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS product_variant product_variant_enum;

-- 3. Carrier Product Mappings Table
CREATE TABLE IF NOT EXISTS carrier_product_mappings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    carrier_id UUID NOT NULL REFERENCES carriers(id) ON DELETE CASCADE,
    crm_product_type VARCHAR(255) NOT NULL,
    schedule_product_code VARCHAR(255) NOT NULL,
    schedule_product_name VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(carrier_id, crm_product_type, schedule_product_code)
);

-- 4. Compensation Schedules Table
CREATE TABLE IF NOT EXISTS compensation_schedules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    carrier_product_mapping_id UUID NOT NULL REFERENCES carrier_product_mappings(id) ON DELETE CASCADE,
    contract_level NUMERIC NOT NULL,
    min_age INT NOT NULL,
    max_age INT NOT NULL,
    term_years INT,
    product_variant product_variant_enum,
    agency_comp_percent NUMERIC NOT NULL,
    advance_months INT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Extend Policy Commissions
ALTER TABLE policy_commissions ADD COLUMN IF NOT EXISTS agency_comp_percent NUMERIC;
ALTER TABLE policy_commissions ADD COLUMN IF NOT EXISTS matched_schedule_id UUID REFERENCES compensation_schedules(id) ON DELETE SET NULL;
ALTER TABLE policy_commissions ADD COLUMN IF NOT EXISTS agency_gross_commission NUMERIC(10,2);
ALTER TABLE policy_commissions ADD COLUMN IF NOT EXISTS agent_commission_percent NUMERIC;
ALTER TABLE policy_commissions ADD COLUMN IF NOT EXISTS agent_advance_months INT;
ALTER TABLE policy_commissions ADD COLUMN IF NOT EXISTS agent_commission_amount NUMERIC(10,2);
ALTER TABLE policy_commissions ADD COLUMN IF NOT EXISTS agency_net_override_spread NUMERIC(10,2);
ALTER TABLE policy_commissions ADD COLUMN IF NOT EXISTS calculated_at TIMESTAMPTZ;
ALTER TABLE policy_commissions ADD COLUMN IF NOT EXISTS calculation_version INT DEFAULT 1;

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_comp_schedules_mapping ON compensation_schedules(carrier_product_mapping_id);
CREATE INDEX IF NOT EXISTS idx_carrier_mappings_carrier ON carrier_product_mappings(carrier_id);
