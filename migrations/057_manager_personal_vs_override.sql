-- 057_manager_personal_vs_override.sql

BEGIN;

-- 1. Drop existing payout_role check constraint on organization_user_comp_rules
ALTER TABLE organization_user_comp_rules DROP CONSTRAINT IF EXISTS organization_user_comp_rules_payout_role_check;

-- 2. Add the updated CHECK constraint to include MANAGER_OVERRIDE
ALTER TABLE organization_user_comp_rules ADD CONSTRAINT organization_user_comp_rules_payout_role_check 
CHECK (payout_role IN ('AGENT', 'MANAGER', 'MANAGER_OVERRIDE'));

-- Add a comment explaining the separate payout roles
COMMENT ON COLUMN organization_user_comp_rules.payout_role IS 'AGENT = personal production for agents, MANAGER = personal production for managers, MANAGER_OVERRIDE = flat override percentage for managers on assigned agents';

COMMIT;
