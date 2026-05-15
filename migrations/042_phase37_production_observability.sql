-- Migration 042: Phase 37 Production Observability

CREATE TABLE IF NOT EXISTS public.book_snapshot_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    snapshot_date DATE NOT NULL,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ NULL,
    duration_ms INTEGER NULL,
    triggered_by TEXT NOT NULL,
    triggered_by_user_id UUID NULL REFERENCES public.users(id),
    run_source TEXT NOT NULL DEFAULT 'BOOK_INTELLIGENCE',
    status TEXT NOT NULL,
    value_rows INTEGER NOT NULL DEFAULT 0,
    cohort_rows INTEGER NOT NULL DEFAULT 0,
    concentration_rows INTEGER NOT NULL DEFAULT 0,
    error_code TEXT NULL,
    error_message TEXT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

    CHECK (triggered_by IN ('CRON','MANUAL')),
    CHECK (status IN ('RUNNING','SUCCESS','FAILED','SKIPPED')),
    CHECK (duration_ms IS NULL OR duration_ms >= 0),
    CHECK (value_rows >= 0),
    CHECK (cohort_rows >= 0),
    CHECK (concentration_rows >= 0)
);

CREATE INDEX IF NOT EXISTS idx_book_snapshot_runs_started_at
ON public.book_snapshot_runs (started_at DESC);

CREATE INDEX IF NOT EXISTS idx_book_snapshot_runs_snapshot_date
ON public.book_snapshot_runs (snapshot_date DESC);

CREATE INDEX IF NOT EXISTS idx_book_snapshot_runs_status
ON public.book_snapshot_runs (status);

CREATE INDEX IF NOT EXISTS idx_book_snapshot_runs_success
ON public.book_snapshot_runs (snapshot_date DESC, completed_at DESC)
WHERE status = 'SUCCESS';
