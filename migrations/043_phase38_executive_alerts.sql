-- Migration 043: Phase 38 Executive Alerts

CREATE TABLE IF NOT EXISTS public.book_alert_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rule_key TEXT UNIQUE NOT NULL,
    is_enabled BOOLEAN NOT NULL DEFAULT true,
    severity TEXT NOT NULL CHECK (severity IN ('INFO','WARNING','CRITICAL')),
    scope_type TEXT NULL CHECK (scope_type IN ('GLOBAL','ORG','MANAGER','AGENT')),
    metric_name TEXT NOT NULL,
    operator TEXT NOT NULL CHECK (operator IN ('LT','LTE','GT','GTE','DELTA_DOWN','DELTA_UP')),
    threshold_value NUMERIC(12,6) NOT NULL,
    lookback_days INTEGER NOT NULL DEFAULT 7 CHECK (lookback_days > 0),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.book_intelligence_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rule_id UUID NULL REFERENCES public.book_alert_rules(id),
    rule_key TEXT NULL,
    dedupe_key TEXT NOT NULL,
    alert_date DATE NOT NULL,
    snapshot_date DATE NOT NULL,
    alert_type TEXT NOT NULL,
    severity TEXT NOT NULL CHECK (severity IN ('INFO','WARNING','CRITICAL')),
    scope_type TEXT NOT NULL CHECK (scope_type IN ('GLOBAL','ORG','MANAGER','AGENT')),
    organization_id UUID NULL REFERENCES public.organizations(id),
    target_user_id UUID NULL REFERENCES public.users(id),
    carrier_id UUID NULL REFERENCES public.carriers(id),
    cohort_month DATE NULL,
    metric_name TEXT NOT NULL,
    metric_value NUMERIC(12,6) NULL,
    threshold_value NUMERIC(12,6) NULL,
    comparison_value NUMERIC(12,6) NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','ACKNOWLEDGED','RESOLVED','DISMISSED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    acknowledged_at TIMESTAMPTZ NULL,
    acknowledged_by_user_id UUID NULL REFERENCES public.users(id),
    resolved_at TIMESTAMPTZ NULL,
    resolved_by_user_id UUID NULL REFERENCES public.users(id),
    dismissed_at TIMESTAMPTZ NULL,
    dismissed_by_user_id UUID NULL REFERENCES public.users(id),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_bia_alert_date ON public.book_intelligence_alerts (alert_date DESC);
CREATE INDEX IF NOT EXISTS idx_bia_snapshot_date ON public.book_intelligence_alerts (snapshot_date DESC);
CREATE INDEX IF NOT EXISTS idx_bia_status ON public.book_intelligence_alerts (status);
CREATE INDEX IF NOT EXISTS idx_bia_severity ON public.book_intelligence_alerts (severity);
CREATE INDEX IF NOT EXISTS idx_bia_alert_type ON public.book_intelligence_alerts (alert_type);
CREATE INDEX IF NOT EXISTS idx_bia_scope_tuple ON public.book_intelligence_alerts (scope_type, organization_id, target_user_id, carrier_id);

-- Idempotency constraint: Durable dedupe key prevents regen of acknowledged alerts
CREATE UNIQUE INDEX IF NOT EXISTS uq_book_intel_alerts_dedupe ON public.book_intelligence_alerts(dedupe_key);

-- Fast lookup for open alerts
CREATE INDEX IF NOT EXISTS idx_bia_open_alerts
ON public.book_intelligence_alerts (severity, snapshot_date DESC, created_at DESC)
WHERE status = 'OPEN';

-- Seed default rules
INSERT INTO public.book_alert_rules (rule_key, severity, metric_name, operator, threshold_value, lookback_days, metadata) VALUES
('persistency_30_drop', 'CRITICAL', 'persistency_30', 'LT', 0.85, 7, '{}'::jsonb),
('persistency_60_drop', 'CRITICAL', 'persistency_60', 'LT', 0.75, 7, '{}'::jsonb),
('persistency_90_drop', 'CRITICAL', 'persistency_90', 'LT', 0.65, 7, '{}'::jsonb),
('persistency_90_delta', 'WARNING', 'persistency_90', 'DELTA_DOWN', 0.10, 7, '{}'::jsonb),
('chargeback_reversal_rate_spike', 'CRITICAL', 'chargeback_reversal_rate', 'GT', 0.20, 7, '{}'::jsonb),
('chargeback_case_rate_spike', 'WARNING', 'chargeback_case_rate', 'GT', 0.15, 7, '{}'::jsonb),
('total_reversal_amount_delta', 'WARNING', 'total_reversal_amount', 'DELTA_UP', 0.25, 7, '{}'::jsonb),
('top_1_carrier_share_risk', 'WARNING', 'top_1_carrier_share', 'GT', 0.35, 7, '{"source":"book_concentration_snapshots"}'::jsonb),
('top_3_carrier_share_risk', 'WARNING', 'top_3_carrier_share', 'GT', 0.70, 7, '{"source":"book_concentration_snapshots"}'::jsonb),
('top_1_producer_share_risk', 'WARNING', 'top_1_producer_share', 'GT', 0.25, 7, '{"source":"book_concentration_snapshots"}'::jsonb),
('top_5_manager_share_risk', 'WARNING', 'top_5_manager_share', 'GT', 0.60, 7, '{"source":"book_concentration_snapshots"}'::jsonb),
('margin_negative', 'CRITICAL', 'net_after_chargebacks_and_spend', 'LT', 0.00, 7, '{}'::jsonb),
('margin_delta_down', 'WARNING', 'net_after_chargebacks_and_spend', 'DELTA_DOWN', 0.20, 7, '{}'::jsonb),
('active_producer_delta', 'WARNING', 'active_producer_count', 'DELTA_DOWN', 0.20, 14, '{}'::jsonb),
('cohort_persistency_60', 'WARNING', 'persistency_60', 'LT', 0.70, 7, '{"source":"book_cohort_snapshots","alert_type":"COHORT"}'::jsonb),
('cohort_persistency_90', 'CRITICAL', 'persistency_90', 'LT', 0.60, 7, '{"source":"book_cohort_snapshots","alert_type":"COHORT"}'::jsonb),
('system_last_run_failed', 'CRITICAL', 'last_run_status', 'GT', 0, 1, '{"source":"book_snapshot_runs"}'::jsonb),
('system_snapshot_stale', 'CRITICAL', 'snapshot_age_hours', 'GT', 48.00, 1, '{"source":"book_snapshot_runs"}'::jsonb),
('system_missing_table_rows', 'CRITICAL', 'missing_table_count', 'GT', 0, 1, '{"source":"book_snapshot_runs"}'::jsonb),
('system_running_stuck', 'CRITICAL', 'running_age_minutes', 'GT', 60.00, 1, '{"source":"book_snapshot_runs"}'::jsonb)
ON CONFLICT (rule_key) DO UPDATE SET
    severity = EXCLUDED.severity,
    metric_name = EXCLUDED.metric_name,
    operator = EXCLUDED.operator,
    threshold_value = EXCLUDED.threshold_value,
    lookback_days = EXCLUDED.lookback_days,
    metadata = EXCLUDED.metadata,
    updated_at = NOW();
