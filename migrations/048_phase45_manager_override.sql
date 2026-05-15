-- 048_phase45_manager_override.sql

ALTER TABLE organizations ADD COLUMN IF NOT EXISTS manager_comp_override_enabled BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE organization_memberships ADD COLUMN IF NOT EXISTS can_edit_agent_comp BOOLEAN NOT NULL DEFAULT false;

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
    v_manager_cap numeric;
    v_org_override boolean;
    v_manager_override boolean;
    v_target_role text;
    v_is_downline boolean;
BEGIN
    -- 1. Prevent Overlapping Active Rules
    SELECT id INTO v_overlap_id
    FROM public.organization_user_comp_rules
    WHERE organization_id = NEW.organization_id
      AND user_id = NEW.user_id
      AND (carrier_id IS NOT DISTINCT FROM NEW.carrier_id)
      AND product_type = NEW.product_type
      AND payout_role = NEW.payout_role
      AND id != NEW.id
      AND daterange(NEW.effective_start_date, COALESCE(NEW.effective_end_date, 'infinity'), '[)') && 
          daterange(effective_start_date, COALESCE(effective_end_date, 'infinity'), '[)');

    IF v_overlap_id IS NOT NULL THEN
        RAISE EXCEPTION 'Overlapping comp rule found for this user, carrier, product, and role.';
    END IF;

    -- 2. Verify NEW.user_id belongs to NEW.organization_id AND is ACTIVE
    SELECT organization_id, membership_role INTO v_user_org, v_target_role
    FROM public.organization_memberships
    WHERE user_id = NEW.user_id AND is_primary = true AND is_active = true LIMIT 1;
    
    IF v_user_org IS NULL OR v_user_org != NEW.organization_id THEN
        RAISE EXCEPTION 'Target user does not have an active primary membership in this organization.';
    END IF;

    -- 3. Verify created_by_user_id is allowed to manage this organization
    SELECT role INTO v_creator_global_role FROM public.users WHERE id = NEW.created_by_user_id;
    IF v_creator_global_role != 'ADMIN' THEN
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
            -- Check Org Flag
            SELECT manager_comp_override_enabled INTO v_org_override
            FROM public.organizations WHERE id = NEW.organization_id;

            IF v_org_override IS NOT TRUE THEN
                RAISE EXCEPTION 'Manager override is not enabled for this organization.';
            END IF;

            -- Check Manager Flag
            IF v_manager_override IS NOT TRUE THEN
                RAISE EXCEPTION 'This manager is not authorized to edit agent compensation.';
            END IF;

            -- Check Target is ORG_AGENT / producer
            IF v_target_role NOT IN ('ORG_AGENT', 'PRODUCER', 'AGENT') THEN
                RAISE EXCEPTION 'Managers can only edit compensation for agents/producers.';
            END IF;

            -- Check Downline
            WITH RECURSIVE downline AS (
                SELECT user_id FROM public.organization_memberships WHERE user_id = NEW.created_by_user_id AND organization_id = NEW.organization_id AND is_active = true
                UNION ALL
                SELECT m.user_id FROM public.organization_memberships m
                INNER JOIN downline d ON m.reports_to_user_id = d.user_id
                WHERE m.organization_id = NEW.organization_id AND m.is_active = true
            )
            SELECT EXISTS(SELECT 1 FROM downline WHERE user_id = NEW.user_id AND user_id != NEW.created_by_user_id) INTO v_is_downline;

            IF v_is_downline IS NOT TRUE THEN
                RAISE EXCEPTION 'Target user is not in the manager''s recursive downline.';
            END IF;

            IF NEW.effective_start_date < COALESCE(NEW.effective_end_date, 'infinity') THEN
                -- Manager Cap Check
                SELECT MAX(payout_percent) INTO v_manager_cap
                FROM public.organization_user_comp_rules
                WHERE user_id = NEW.created_by_user_id
                  AND organization_id = NEW.organization_id
                  AND product_type = NEW.product_type
                  AND contract_assignment_type = NEW.contract_assignment_type
                  AND (carrier_id IS NOT DISTINCT FROM NEW.carrier_id)
                  AND daterange(NEW.effective_start_date, COALESCE(NEW.effective_end_date, 'infinity'), '[)') && 
                      daterange(effective_start_date, COALESCE(effective_end_date, 'infinity'), '[)');

                IF v_manager_cap IS NULL THEN
                    RAISE EXCEPTION 'Manager has no active compensation authority for this product/date.';
                END IF;

                IF NEW.payout_percent > v_manager_cap THEN
                    RAISE EXCEPTION 'Agent payout (%) cannot exceed manager authority cap (%)', NEW.payout_percent, v_manager_cap;
                END IF;
            END IF;
        END IF;
    END IF;

    IF NEW.effective_start_date < COALESCE(NEW.effective_end_date, 'infinity') THEN
        -- 4. Check against Organization Contract Caps
        SELECT top_contract_percent, allowed_agency_retention_percent
        INTO v_top_contract, v_retention
        FROM public.organization_contracts
        WHERE organization_id = NEW.organization_id
          AND (carrier_id IS NOT DISTINCT FROM NEW.carrier_id)
          AND product_type = NEW.product_type
          AND is_active = true
          AND daterange(NEW.effective_start_date, COALESCE(NEW.effective_end_date, 'infinity'), '[)') && 
              daterange(effective_start_date, COALESCE(effective_end_date, 'infinity'), '[)')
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
    END IF;

    RETURN NEW;
END;
$function$;
