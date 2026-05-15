import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });
async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    
    // Fix org contracts trigger
    await pool.query(`
CREATE OR REPLACE FUNCTION public.prevent_overlapping_org_contracts()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_overlap_id uuid;
BEGIN
    IF NEW.is_active = true THEN
        SELECT id INTO v_overlap_id
        FROM public.organization_contracts
        WHERE organization_id = NEW.organization_id
          AND carrier_id = NEW.carrier_id
          AND (carrier_product_name = NEW.carrier_product_name OR (carrier_product_name IS NULL AND NEW.carrier_product_name IS NULL))
          AND product_type = NEW.product_type
          AND is_active = true
          AND id != NEW.id
          AND daterange(NEW.effective_start_date, COALESCE(NEW.effective_end_date, 'infinity'), '[)') && 
              daterange(effective_start_date, COALESCE(effective_end_date, 'infinity'), '[)');
              
        IF v_overlap_id IS NOT NULL THEN
            RAISE EXCEPTION 'Overlapping active organization contract found for this carrier, product, and carrier_product_name.';
        END IF;
    END IF;
    RETURN NEW;
END;
$function$
    `);
    
    // Fix user comp rules trigger
    await pool.query(`
CREATE OR REPLACE FUNCTION public.validate_comp_rules_strict()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_top_contract numeric;
    v_retention numeric;
    v_max_allowed numeric;
    v_user_org uuid;
    v_creator_global_role text;
    v_creator_org_role text;
    v_overlap_id uuid;
    v_org_override boolean;
    v_manager_override boolean;
    v_is_downline boolean;
BEGIN
    -- 1. Prevent Overlapping Active Rules
    SELECT id INTO v_overlap_id
    FROM public.organization_user_comp_rules
    WHERE organization_id = NEW.organization_id
      AND user_id = NEW.user_id
      AND (carrier_id = NEW.carrier_id OR (carrier_id IS NULL AND NEW.carrier_id IS NULL))
      AND (carrier_product_name = NEW.carrier_product_name OR (carrier_product_name IS NULL AND NEW.carrier_product_name IS NULL))
      AND product_type = NEW.product_type
      AND payout_role = NEW.payout_role
      AND id != NEW.id
      AND daterange(NEW.effective_start_date, COALESCE(NEW.effective_end_date, 'infinity'), '[)') && 
          daterange(effective_start_date, COALESCE(effective_end_date, 'infinity'), '[)');

    IF v_overlap_id IS NOT NULL THEN
        RAISE EXCEPTION 'Overlapping comp rule found for this user, carrier, carrier_product_name, product, and role.';
    END IF;

    -- 2. Verify NEW.user_id belongs to NEW.organization_id
    SELECT organization_id INTO v_user_org
    FROM public.organization_memberships
    WHERE user_id = NEW.user_id AND is_active = true LIMIT 1;
    
    IF v_user_org IS NULL OR v_user_org != NEW.organization_id THEN
        RAISE EXCEPTION 'Target user does not have an active membership in this organization.';
    END IF;

    -- 3. Verify created_by_user_id is allowed to manage this organization
    SELECT role INTO v_creator_global_role FROM public.users WHERE id = NEW.created_by_user_id;
    IF v_creator_global_role NOT IN ('ADMIN', 'OPS') THEN
        SELECT membership_role, can_edit_agent_comp INTO v_creator_org_role, v_manager_override
        FROM public.organization_memberships
        WHERE user_id = NEW.created_by_user_id AND organization_id = NEW.organization_id AND is_active = true LIMIT 1;
        
        IF v_creator_org_role IS NULL THEN
            RAISE EXCEPTION 'Creator does not have permission to manage payouts for this organization.';
        END IF;

        IF v_creator_org_role NOT IN ('ORG_ADMIN', 'ORG_OWNER', 'ORG_MANAGER') THEN
            RAISE EXCEPTION 'Creator does not have permission to manage payouts for this organization.';
        END IF;

        IF v_creator_org_role = 'ORG_MANAGER' THEN
            SELECT manager_comp_override_enabled INTO v_org_override
            FROM public.organizations WHERE id = NEW.organization_id;

            IF v_org_override IS NOT TRUE OR v_manager_override IS NOT TRUE THEN
                RAISE EXCEPTION 'Manager compensation overrides are not enabled for this organization or manager.';
            END IF;
        END IF;
    END IF;

    -- 4. Check against Organization Contract Caps
    SELECT top_contract_percent, allowed_agency_retention_percent
    INTO v_top_contract, v_retention
    FROM public.organization_contracts
    WHERE organization_id = NEW.organization_id
      AND (carrier_id = NEW.carrier_id OR NEW.carrier_id IS NULL)
      AND (carrier_product_name = NEW.carrier_product_name OR NEW.carrier_product_name IS NULL)
      AND product_type = NEW.product_type
      AND is_active = true
      AND daterange(NEW.effective_start_date, COALESCE(NEW.effective_end_date, 'infinity'), '[)') && 
          daterange(effective_start_date, COALESCE(effective_end_date, 'infinity'), '[)')
    ORDER BY effective_start_date DESC
    LIMIT 1;

    IF v_top_contract IS NULL THEN
        RAISE EXCEPTION 'No active organization contract found for this product/carrier/carrier_product_name. Cannot assign payout.';
    END IF;

    -- Calculate Effective Max Allowed Payout
    v_max_allowed := v_top_contract;
    IF v_retention IS NOT NULL THEN
        v_max_allowed := v_top_contract - v_retention;
    END IF;

    IF NEW.payout_percent > v_max_allowed THEN
        RAISE EXCEPTION 'Payout percent (%) cannot exceed the effective organization max cap (%)', NEW.payout_percent, v_max_allowed;
    END IF;

    RETURN NEW;
END;
$function$
    `);
    console.log('Fixed daterange boundaries!');
    await pool.end();
}
run();
