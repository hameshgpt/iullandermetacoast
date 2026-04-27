-- 1. Redefine the organization stamping function to be mandatory with relational fallback
CREATE OR REPLACE FUNCTION public.stamp_organization_id()
RETURNS TRIGGER AS $$
DECLARE
    v_org_id uuid;
    v_session_org text;
BEGIN
    IF NEW.organization_id IS NULL THEN
        -- 1. Try Relational Fallback first
        IF TG_TABLE_NAME = 'policies' THEN
            -- inherit from applications.organization_id if exists
            IF NEW.application_id IS NOT NULL THEN
                SELECT organization_id INTO v_org_id FROM public.applications WHERE id = NEW.application_id;
                IF v_org_id IS NOT NULL THEN
                    NEW.organization_id := v_org_id;
                    RETURN NEW;
                END IF;
            END IF;
        ELSIF TG_TABLE_NAME = 'policy_commissions' THEN
            -- inherit from policies.organization_id if exists
            IF NEW.policy_id IS NOT NULL THEN
                SELECT organization_id INTO v_org_id FROM public.policies WHERE id = NEW.policy_id;
                IF v_org_id IS NOT NULL THEN
                    NEW.organization_id := v_org_id;
                    RETURN NEW;
                END IF;
            END IF;
        END IF;

        -- 2. Try Session Context Fallback
        v_session_org := current_setting('app.organization_id', true);
        IF v_session_org IS NOT NULL AND v_session_org != '' THEN
            NEW.organization_id := v_session_org::uuid;
            RETURN NEW;
        END IF;
        
        -- 3. Exception Rules
        -- For 'users' table, we allow NULL temporarily because the new user creation/invite 
        -- flow has not yet been refactored to explicitly pass the inviting org's context,
        -- and self-serve onboarding may occur outside an authenticated org session.
        IF TG_TABLE_NAME = 'users' THEN
            RETURN NEW;
        END IF;

        -- For all other operational tables, FAIL HARD.
        RAISE EXCEPTION 'organization_id cannot be null for table %. Context missing.', TG_TABLE_NAME;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- (The triggers already exist on the tables and will automatically use this updated function)

-- 2. Set operational tables to NOT NULL for organization_id
ALTER TABLE public.leads ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE public.clients ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE public.applications ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE public.policies ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE public.policy_commissions ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE public.agent_paid_media_facts ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE public.agent_paid_media_intelligence ALTER COLUMN organization_id SET NOT NULL;

-- 3. Consistency guardrail between users and memberships
CREATE OR REPLACE FUNCTION public.sync_user_organization()
RETURNS TRIGGER AS $$
BEGIN
    -- If a primary membership is created or updated to be active, sync its org_id to the user record
    IF NEW.is_primary = true AND NEW.is_active = true THEN
        UPDATE public.users 
        SET organization_id = NEW.organization_id 
        WHERE id = NEW.user_id AND (organization_id IS NULL OR organization_id != NEW.organization_id);
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_sync_user_organization
AFTER INSERT OR UPDATE ON public.organization_memberships
FOR EACH ROW EXECUTE FUNCTION public.sync_user_organization();
