-- Migration 015: Phase 10C Cutover - Commission Snapshots & Immutability

-- 1. Add snapshot_organization_id field (others were added in 013)
ALTER TABLE public.policy_commissions ADD COLUMN snapshot_organization_id UUID REFERENCES public.organizations(id);

-- 2. Create the immutability trigger function
CREATE OR REPLACE FUNCTION enforce_commission_snapshot_immutability()
RETURNS TRIGGER AS $$
BEGIN
    -- Allow initial insert natively
    IF TG_OP = 'INSERT' THEN
        RETURN NEW;
    END IF;

    -- Allow admin repair if specific context is active
    -- Backend will use SET LOCAL mcf.admin_bypass = 'true' when intentionally forcing a recalculation
    IF current_setting('mcf.admin_bypass', true) = 'true' THEN
        RETURN NEW;
    END IF;

    -- Standard updates (like changing status, paid amounts, etc.) are allowed ONLY IF they do not touch the snapshot fingerprint.
    IF NEW.organization_contract_id IS DISTINCT FROM OLD.organization_contract_id OR
       NEW.organization_user_comp_rule_id IS DISTINCT FROM OLD.organization_user_comp_rule_id OR
       NEW.snapshot_top_contract_percent IS DISTINCT FROM OLD.snapshot_top_contract_percent OR
       NEW.snapshot_allowed_agency_retention_percent IS DISTINCT FROM OLD.snapshot_allowed_agency_retention_percent OR
       NEW.snapshot_payout_percent IS DISTINCT FROM OLD.snapshot_payout_percent OR
       NEW.snapshot_contract_assignment_type IS DISTINCT FROM OLD.snapshot_contract_assignment_type OR
       NEW.snapshot_payout_role IS DISTINCT FROM OLD.snapshot_payout_role OR
       NEW.snapshot_organization_id IS DISTINCT FROM OLD.snapshot_organization_id OR
       NEW.calc_version IS DISTINCT FROM OLD.calc_version THEN
        
        RAISE EXCEPTION 'Immutable snapshot fields on policy_commissions cannot be modified natively. Admin recalculation override required.';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 2. Attach trigger to policy_commissions
DROP TRIGGER IF EXISTS trg_enforce_commission_snapshot_immutability ON policy_commissions;
CREATE TRIGGER trg_enforce_commission_snapshot_immutability
BEFORE UPDATE ON policy_commissions
FOR EACH ROW
EXECUTE FUNCTION enforce_commission_snapshot_immutability();
