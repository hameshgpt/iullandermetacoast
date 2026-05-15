-- Phase 53: FFL Comp Grid Refactor

-- 1. Create FFL Comp Grid Table
CREATE TABLE public.ffl_comp_grid (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    carrier_name character varying(255) NOT NULL,
    carrier_product_name character varying(255) NOT NULL,
    coverage_family character varying(100) NOT NULL,
    ffl_contract_level numeric NOT NULL,
    payout_percent numeric(8,4) NOT NULL,
    effective_start_date date NOT NULL,
    source_label character varying(255),
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- Uniqueness constraint: no duplicate active rows for the same entity and start date
CREATE UNIQUE INDEX idx_ffl_comp_grid_unique 
ON public.ffl_comp_grid (carrier_name, carrier_product_name, coverage_family, ffl_contract_level, effective_start_date) 
WHERE is_active = true;

-- 2. Alter organization_contracts
ALTER TABLE public.organization_contracts
ADD COLUMN carrier_product_name character varying(255),
ADD COLUMN ffl_contract_level numeric,
ADD COLUMN is_manual_override boolean DEFAULT false NOT NULL,
ADD COLUMN manual_override_reason text,
ADD COLUMN source_grid_id uuid REFERENCES public.ffl_comp_grid(id);

-- 3. Alter organization_user_comp_rules
ALTER TABLE public.organization_user_comp_rules
ADD COLUMN carrier_product_name character varying(255);

-- 4. Update prevent_overlapping_org_contracts Trigger
CREATE OR REPLACE FUNCTION public.prevent_overlapping_org_contracts()
RETURNS TRIGGER AS $$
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
          AND daterange(NEW.effective_start_date, COALESCE(NEW.effective_end_date, 'infinity'), '[]') && 
              daterange(effective_start_date, COALESCE(effective_end_date, 'infinity'), '[]');
              
        IF v_overlap_id IS NOT NULL THEN
            RAISE EXCEPTION 'Overlapping active organization contract found for this carrier, product, and carrier_product_name.';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 5. Update validate_comp_rules_strict Trigger
CREATE OR REPLACE FUNCTION public.validate_comp_rules_strict()
RETURNS TRIGGER AS $$
DECLARE
    v_top_contract numeric;
    v_retention numeric;
    v_max_allowed numeric;
    v_user_org uuid;
    v_creator_global_role text;
    v_creator_org_role text;
    v_overlap_id uuid;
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
      AND daterange(NEW.effective_start_date, COALESCE(NEW.effective_end_date, 'infinity'), '[]') && 
          daterange(effective_start_date, COALESCE(effective_end_date, 'infinity'), '[]');

    IF v_overlap_id IS NOT NULL THEN
        RAISE EXCEPTION 'Overlapping comp rule found for this user, carrier, carrier_product_name, product, and role.';
    END IF;

    -- 2. Verify NEW.user_id belongs to NEW.organization_id
    SELECT organization_id INTO v_user_org
    FROM public.organization_memberships
    WHERE user_id = NEW.user_id AND is_primary = true AND is_active = true LIMIT 1;
    
    IF v_user_org IS NULL OR v_user_org != NEW.organization_id THEN
        RAISE EXCEPTION 'Target user does not have an active primary membership in this organization.';
    END IF;

    -- 3. Verify created_by_user_id is allowed to manage this organization
    SELECT role INTO v_creator_global_role FROM public.users WHERE id = NEW.created_by_user_id;
    IF v_creator_global_role NOT IN ('ADMIN', 'OPS') THEN
        SELECT membership_role INTO v_creator_org_role
        FROM public.organization_memberships
        WHERE user_id = NEW.created_by_user_id AND organization_id = NEW.organization_id AND is_active = true LIMIT 1;
        
        IF v_creator_org_role IS NULL OR v_creator_org_role NOT IN ('ORG_ADMIN', 'ORG_OWNER') THEN
            RAISE EXCEPTION 'Creator does not have permission to manage payouts for this organization.';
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
      AND daterange(NEW.effective_start_date, COALESCE(NEW.effective_end_date, 'infinity'), '[]') && 
          daterange(effective_start_date, COALESCE(effective_end_date, 'infinity'), '[]')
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
$$ LANGUAGE plpgsql;
