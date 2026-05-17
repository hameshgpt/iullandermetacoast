const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
async function fix() {
  await pool.query(`
CREATE OR REPLACE FUNCTION public.validate_comp_rules_strict()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_top_contract DECIMAL(5,2);
    v_retention DECIMAL(5,2);
    v_max_allowed DECIMAL(5,2);
BEGIN
    -- Skip validation for closed/empty ranges (e.g. when terminating a rule created today)
    IF NEW.effective_end_date IS NOT NULL AND NEW.effective_start_date >= NEW.effective_end_date THEN
        RETURN NEW;
    END IF;

    -- Ensure exactly one contract source provides the top cap
    SELECT top_contract_percent, allowed_agency_retention_percent 
    INTO v_top_contract, v_retention
    FROM organization_contracts
    WHERE organization_id = NEW.organization_id
      AND carrier_id = NEW.carrier_id
      AND carrier_product_name = NEW.carrier_product_name
      AND product_type = NEW.product_type
      AND is_active = true
      AND daterange(NEW.effective_start_date, COALESCE(NEW.effective_end_date, 'infinity'), '[)') && 
          daterange(effective_start_date, COALESCE(effective_end_date, 'infinity'), '[)')
    ORDER BY effective_start_date DESC
    LIMIT 1;

    IF v_top_contract IS NULL THEN
        RAISE EXCEPTION 'No agency comp schedule exists for this carrier/product. Contact Master Admin.';
    END IF;

    -- Calculate Effective Max Allowed Payout
    v_max_allowed := v_top_contract;
    IF v_retention IS NOT NULL THEN
        v_max_allowed := v_top_contract - v_retention;
    END IF;

    IF NEW.payout_percent > v_max_allowed THEN
        RAISE EXCEPTION 'Payout cannot exceed your agency max comp of %%% for this carrier/product.', v_max_allowed;
    END IF;

    RETURN NEW;
END;
$function$;
  `);
  console.log("Trigger updated.");
  process.exit(0);
}
fix();
