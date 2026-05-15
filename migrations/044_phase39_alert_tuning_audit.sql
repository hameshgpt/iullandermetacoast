CREATE TABLE IF NOT EXISTS public.book_alert_rule_audit (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rule_id UUID NOT NULL REFERENCES public.book_alert_rules(id) ON DELETE CASCADE,
    changed_by_user_id UUID NOT NULL REFERENCES public.users(id),
    changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    previous_values JSONB NOT NULL,
    new_values JSONB NOT NULL,
    change_reason TEXT NULL
);

CREATE INDEX IF NOT EXISTS idx_book_alert_rule_audit_rule_id ON public.book_alert_rule_audit(rule_id);
CREATE INDEX IF NOT EXISTS idx_book_alert_rule_audit_changed_at ON public.book_alert_rule_audit(changed_at);
