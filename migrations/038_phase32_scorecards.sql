-- 038_phase32_scorecards.sql

-- 1. Create performance_standard_sets
CREATE TABLE IF NOT EXISTS public.performance_standard_sets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    scope_type TEXT NOT NULL CHECK (scope_type IN ('GLOBAL','ORG','MANAGER','AGENT')),
    organization_id UUID NULL REFERENCES public.organizations(id),
    target_user_id UUID NULL REFERENCES public.users(id),
    is_default BOOLEAN NOT NULL DEFAULT false,
    window_type TEXT NOT NULL CHECK (window_type IN ('MTD','LAST_30D','LAST_60D','LAST_90D','CUSTOM')),
    custom_start_date DATE NULL,
    custom_end_date DATE NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by_user_id UUID NULL REFERENCES public.users(id),

    CONSTRAINT chk_perf_std_scope_shape CHECK (
        (scope_type = 'GLOBAL'  AND organization_id IS NULL AND target_user_id IS NULL) OR
        (scope_type = 'ORG'     AND organization_id IS NOT NULL AND target_user_id IS NULL) OR
        (scope_type = 'MANAGER' AND organization_id IS NULL AND target_user_id IS NOT NULL) OR
        (scope_type = 'AGENT'   AND organization_id IS NULL AND target_user_id IS NOT NULL)
    ),

    CONSTRAINT chk_perf_std_custom_window CHECK (
        (window_type <> 'CUSTOM' AND custom_start_date IS NULL AND custom_end_date IS NULL) OR
        (window_type = 'CUSTOM'  AND custom_start_date IS NOT NULL AND custom_end_date IS NOT NULL AND custom_start_date <= custom_end_date)
    )
);

CREATE INDEX IF NOT EXISTS idx_perf_std_sets_org
    ON public.performance_standard_sets(organization_id);

CREATE INDEX IF NOT EXISTS idx_perf_std_sets_scope
    ON public.performance_standard_sets(scope_type);

CREATE INDEX IF NOT EXISTS idx_perf_std_sets_target_user
    ON public.performance_standard_sets(target_user_id);

-- One default per scope target
CREATE UNIQUE INDEX IF NOT EXISTS uq_perf_std_default_global
    ON public.performance_standard_sets(is_default)
    WHERE is_default = true AND scope_type = 'GLOBAL';

CREATE UNIQUE INDEX IF NOT EXISTS uq_perf_std_default_org
    ON public.performance_standard_sets(organization_id)
    WHERE is_default = true AND scope_type = 'ORG';

CREATE UNIQUE INDEX IF NOT EXISTS uq_perf_std_default_manager
    ON public.performance_standard_sets(target_user_id)
    WHERE is_default = true AND scope_type = 'MANAGER';

CREATE UNIQUE INDEX IF NOT EXISTS uq_perf_std_default_agent
    ON public.performance_standard_sets(target_user_id)
    WHERE is_default = true AND scope_type = 'AGENT';

-- 2. Create performance_standard_rules
CREATE TABLE IF NOT EXISTS public.performance_standard_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    standard_set_id UUID NOT NULL REFERENCES public.performance_standard_sets(id) ON DELETE CASCADE,
    metric_key TEXT NOT NULL,
    operator TEXT NOT NULL CHECK (operator IN ('GT','GTE','LT','LTE','EQ')),
    threshold_value NUMERIC(12,4) NOT NULL,
    severity TEXT NOT NULL CHECK (severity IN ('INFO','WARN','FAIL')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_perf_std_rules_set
    ON public.performance_standard_rules(standard_set_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_perf_std_rules_no_duplicates
    ON public.performance_standard_rules(standard_set_id, metric_key, operator, severity, threshold_value);
