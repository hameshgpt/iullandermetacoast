-- 1. Create Organization Stamping Function
CREATE OR REPLACE FUNCTION public.stamp_organization_id()
RETURNS TRIGGER AS $$
DECLARE
    v_org_id text;
BEGIN
    IF NEW.organization_id IS NULL THEN
        v_org_id := current_setting('app.organization_id', true);
        IF v_org_id IS NOT NULL AND v_org_id != '' THEN
            NEW.organization_id := v_org_id::uuid;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Attach trigger to all required tables
CREATE TRIGGER trg_stamp_org_users BEFORE INSERT ON public.users FOR EACH ROW EXECUTE FUNCTION public.stamp_organization_id();
CREATE TRIGGER trg_stamp_org_leads BEFORE INSERT ON public.leads FOR EACH ROW EXECUTE FUNCTION public.stamp_organization_id();
CREATE TRIGGER trg_stamp_org_clients BEFORE INSERT ON public.clients FOR EACH ROW EXECUTE FUNCTION public.stamp_organization_id();
CREATE TRIGGER trg_stamp_org_applications BEFORE INSERT ON public.applications FOR EACH ROW EXECUTE FUNCTION public.stamp_organization_id();
CREATE TRIGGER trg_stamp_org_policies BEFORE INSERT ON public.policies FOR EACH ROW EXECUTE FUNCTION public.stamp_organization_id();
CREATE TRIGGER trg_stamp_org_policy_commissions BEFORE INSERT ON public.policy_commissions FOR EACH ROW EXECUTE FUNCTION public.stamp_organization_id();
CREATE TRIGGER trg_stamp_org_agent_paid_media_facts BEFORE INSERT ON public.agent_paid_media_facts FOR EACH ROW EXECUTE FUNCTION public.stamp_organization_id();
CREATE TRIGGER trg_stamp_org_agent_paid_media_intelligence BEFORE INSERT ON public.agent_paid_media_intelligence FOR EACH ROW EXECUTE FUNCTION public.stamp_organization_id();


-- 2. Create Same-Org Hierarchy Guardrail
CREATE OR REPLACE FUNCTION public.enforce_same_org_hierarchy()
RETURNS TRIGGER AS $$
DECLARE
    v_manager_org_id uuid;
BEGIN
    IF NEW.reports_to_user_id IS NOT NULL THEN
        SELECT organization_id INTO v_manager_org_id
        FROM public.organization_memberships
        WHERE user_id = NEW.reports_to_user_id
          AND is_primary = true
          AND is_active = true
        LIMIT 1;

        IF v_manager_org_id IS NULL OR v_manager_org_id != NEW.organization_id THEN
            RAISE EXCEPTION 'reports_to_user_id must belong to the same organization';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_check_same_org_hierarchy
BEFORE INSERT OR UPDATE ON public.organization_memberships
FOR EACH ROW EXECUTE FUNCTION public.enforce_same_org_hierarchy();
