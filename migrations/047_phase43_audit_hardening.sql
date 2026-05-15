-- Phase 43: Audit Hardening

-- 1. Expand Enum Types
ALTER TYPE entity_type ADD VALUE IF NOT EXISTS 'ORGANIZATION_CONTRACT';
ALTER TYPE entity_type ADD VALUE IF NOT EXISTS 'ORGANIZATION';
ALTER TYPE entity_type ADD VALUE IF NOT EXISTS 'COMP_RULE';
ALTER TYPE entity_type ADD VALUE IF NOT EXISTS 'MEMBERSHIP';

-- 2. Expand audit_logs schema (Backward Compatible)
ALTER TABLE public.audit_logs 
  ADD COLUMN IF NOT EXISTS actor_role VARCHAR(50),
  ADD COLUMN IF NOT EXISTS organization_id UUID,
  ADD COLUMN IF NOT EXISTS target_user_id UUID,
  ADD COLUMN IF NOT EXISTS denied_reason TEXT,
  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb NOT NULL;

-- Create Indexes
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_role ON public.audit_logs(actor_role);
CREATE INDEX IF NOT EXISTS idx_audit_logs_organization_id ON public.audit_logs(organization_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_target_user_id ON public.audit_logs(target_user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_metadata_gin ON public.audit_logs USING GIN(metadata);

-- 2. Create System Events Trigger Functions

-- Organization User Comp Rules
CREATE OR REPLACE FUNCTION audit_comp_rule_changes() RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' OR 
       (TG_OP = 'UPDATE' AND (
           OLD.payout_percent IS DISTINCT FROM NEW.payout_percent OR
           OLD.effective_end_date IS DISTINCT FROM NEW.effective_end_date
       )) OR TG_OP = 'DELETE' THEN
        INSERT INTO public.system_events (event_type, entity_type, entity_id, actor_user_id, payload, created_at)
        VALUES (
            TG_OP || '_COMP_RULE',
            'COMP_RULE',
            COALESCE(NEW.id, OLD.id),
            app_user_id(),
            jsonb_build_object(
                'old', row_to_json(OLD),
                'new', row_to_json(NEW),
                'organization_id', COALESCE(NEW.organization_id, OLD.organization_id),
                'user_id', COALESCE(NEW.user_id, OLD.user_id)
            ),
            NOW()
        );
    END IF;
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_comp_rule_changes ON public.organization_user_comp_rules;
CREATE TRIGGER trg_audit_comp_rule_changes
AFTER INSERT OR UPDATE OR DELETE ON public.organization_user_comp_rules
FOR EACH ROW EXECUTE FUNCTION audit_comp_rule_changes();


-- Organization Memberships
CREATE OR REPLACE FUNCTION audit_membership_changes() RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' OR 
       (TG_OP = 'UPDATE' AND (
           OLD.membership_role IS DISTINCT FROM NEW.membership_role OR
           OLD.reports_to_user_id IS DISTINCT FROM NEW.reports_to_user_id OR
           OLD.is_active IS DISTINCT FROM NEW.is_active
       )) OR TG_OP = 'DELETE' THEN
        INSERT INTO public.system_events (event_type, entity_type, entity_id, actor_user_id, payload, created_at)
        VALUES (
            TG_OP || '_MEMBERSHIP',
            'MEMBERSHIP',
            COALESCE(NEW.id, OLD.id),
            app_user_id(),
            jsonb_build_object(
                'old', row_to_json(OLD),
                'new', row_to_json(NEW),
                'organization_id', COALESCE(NEW.organization_id, OLD.organization_id),
                'user_id', COALESCE(NEW.user_id, OLD.user_id)
            ),
            NOW()
        );
    END IF;
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_membership_changes ON public.organization_memberships;
CREATE TRIGGER trg_audit_membership_changes
AFTER INSERT OR UPDATE OR DELETE ON public.organization_memberships
FOR EACH ROW EXECUTE FUNCTION audit_membership_changes();


-- Users
CREATE OR REPLACE FUNCTION audit_user_status_changes() RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND (
        OLD.status IS DISTINCT FROM NEW.status OR
        OLD.is_active IS DISTINCT FROM NEW.is_active OR
        OLD.disabled_at IS DISTINCT FROM NEW.disabled_at
    ) THEN
        INSERT INTO public.system_events (event_type, entity_type, entity_id, actor_user_id, payload, created_at)
        VALUES (
            'USER_STATUS_CHANGE',
            'USER',
            NEW.id,
            app_user_id(),
            jsonb_build_object(
                'old_status', OLD.status,
                'new_status', NEW.status,
                'old_is_active', OLD.is_active,
                'new_is_active', NEW.is_active,
                'disabled_reason', NEW.disabled_reason
            ),
            NOW()
        );
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_user_status_changes ON public.users;
CREATE TRIGGER trg_audit_user_status_changes
AFTER UPDATE ON public.users
FOR EACH ROW EXECUTE FUNCTION audit_user_status_changes();


-- Organizations
CREATE OR REPLACE FUNCTION audit_organization_changes() RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND (
        OLD.is_active IS DISTINCT FROM NEW.is_active
    ) THEN
        INSERT INTO public.system_events (event_type, entity_type, entity_id, actor_user_id, payload, created_at)
        VALUES (
            'ORG_STATUS_CHANGE',
            'ORGANIZATION',
            NEW.id,
            app_user_id(),
            jsonb_build_object(
                'old_is_active', OLD.is_active,
                'new_is_active', NEW.is_active
            ),
            NOW()
        );
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_organization_changes ON public.organizations;
CREATE TRIGGER trg_audit_organization_changes
AFTER UPDATE ON public.organizations
FOR EACH ROW EXECUTE FUNCTION audit_organization_changes();
