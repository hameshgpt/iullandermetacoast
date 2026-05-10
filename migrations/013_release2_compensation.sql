-- 1. Create Organization Contracts Table
CREATE TABLE public.organization_contracts (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    organization_id uuid NOT NULL REFERENCES public.organizations(id),
    carrier_id uuid NOT NULL REFERENCES public.carriers(id),
    product_type text NOT NULL,
    top_contract_percent numeric(8,4) NOT NULL,
    allowed_agency_retention_percent numeric(8,4),
    effective_start_date date NOT NULL,
    effective_end_date date,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- Indexes for organization_contracts
CREATE INDEX idx_org_contracts_org_carrier_prod_start 
ON public.organization_contracts(organization_id, carrier_id, product_type, effective_start_date);

-- Trigger to prevent overlapping active contracts for same org/carrier/product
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
          AND product_type = NEW.product_type
          AND is_active = true
          AND id != NEW.id
          AND daterange(NEW.effective_start_date, COALESCE(NEW.effective_end_date, 'infinity'), '[]') && 
              daterange(effective_start_date, COALESCE(effective_end_date, 'infinity'), '[]');
              
        IF v_overlap_id IS NOT NULL THEN
            RAISE EXCEPTION 'Overlapping active organization contract found for this carrier and product.';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_prevent_overlap_org_contracts
BEFORE INSERT OR UPDATE ON public.organization_contracts
FOR EACH ROW EXECUTE FUNCTION public.prevent_overlapping_org_contracts();


-- 2. Create Organization User Comp Rules Table
CREATE TABLE public.organization_user_comp_rules (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    organization_id uuid NOT NULL REFERENCES public.organizations(id),
    user_id uuid NOT NULL REFERENCES public.users(id),
    carrier_id uuid REFERENCES public.carriers(id),
    product_type text NOT NULL,
    payout_percent numeric(8,4) NOT NULL,
    advance_months integer,
    payout_role text NOT NULL CHECK (payout_role IN ('AGENT', 'MANAGER')),
    contract_assignment_type text NOT NULL CHECK (contract_assignment_type IN ('INTERNAL_PAYOUT', 'DIRECT_DOWNLINE_CONTRACT')),
    effective_start_date date NOT NULL,
    effective_end_date date,
    created_by_user_id uuid NOT NULL REFERENCES public.users(id),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- Indexes for organization_user_comp_rules
CREATE INDEX idx_org_user_comp_org_user_carrier_prod_start 
ON public.organization_user_comp_rules(organization_id, user_id, carrier_id, product_type, effective_start_date);


-- 3. Strict Compensation Validation Trigger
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
    -- Assuming a rule is considered "active" if it hasn't expired.
    SELECT id INTO v_overlap_id
    FROM public.organization_user_comp_rules
    WHERE organization_id = NEW.organization_id
      AND user_id = NEW.user_id
      AND (carrier_id = NEW.carrier_id OR (carrier_id IS NULL AND NEW.carrier_id IS NULL))
      AND product_type = NEW.product_type
      AND payout_role = NEW.payout_role
      AND id != NEW.id
      AND daterange(NEW.effective_start_date, COALESCE(NEW.effective_end_date, 'infinity'), '[]') && 
          daterange(effective_start_date, COALESCE(effective_end_date, 'infinity'), '[]');

    IF v_overlap_id IS NOT NULL THEN
        RAISE EXCEPTION 'Overlapping comp rule found for this user, carrier, product, and role.';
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
      AND product_type = NEW.product_type
      AND is_active = true
      AND daterange(NEW.effective_start_date, COALESCE(NEW.effective_end_date, 'infinity'), '[]') && 
          daterange(effective_start_date, COALESCE(effective_end_date, 'infinity'), '[]')
    ORDER BY effective_start_date DESC
    LIMIT 1;

    IF v_top_contract IS NULL THEN
        RAISE EXCEPTION 'No active organization contract found for this product/carrier. Cannot assign payout.';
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

CREATE TRIGGER trg_validate_comp_rules_strict
BEFORE INSERT OR UPDATE ON public.organization_user_comp_rules
FOR EACH ROW EXECUTE FUNCTION public.validate_comp_rules_strict();
