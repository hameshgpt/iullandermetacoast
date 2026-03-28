-- Compensation Engine Hardening Migrations

-- 1. Protect variant enum if not already done (it is already an ENUM natively)
-- 2. Strictly constrain term_years 
ALTER TABLE applications ADD CONSTRAINT chk_term_years CHECK (term_years IS NULL OR term_years IN (10, 15, 20, 30));

-- 3. Set standard defaults precisely according to math engine spec (35 representing 35% in stored logic)
ALTER TABLE policy_commissions ALTER COLUMN agent_commission_percent SET DEFAULT 35;
ALTER TABLE policy_commissions ALTER COLUMN agent_advance_months SET DEFAULT 9;

-- 4. Make comp_status deterministic and rigorous
ALTER TABLE policy_commissions ADD CONSTRAINT chk_comp_status CHECK (comp_status IN ('CALCULATED', 'NEEDS_REVIEW', 'OVERRIDDEN'));

-- 5. Build strict, highly deterministic lookup path index
CREATE INDEX IF NOT EXISTS idx_comp_schedules_lookup 
ON compensation_schedules (carrier_product_mapping_id, contract_level, term_years, product_variant);
