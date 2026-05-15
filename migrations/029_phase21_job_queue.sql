BEGIN;

-- 1. Job Queue Table
CREATE TABLE IF NOT EXISTS job_queue (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NULL REFERENCES organizations(id) ON DELETE CASCADE,
    job_type TEXT NOT NULL CHECK (
        job_type IN (
            'SEND_NOTIFICATION',
            'SEND_EMAIL',
            'RUN_DIGEST',
            'GENERATE_COMMUNICATION_DRAFT'
        )
    ),
    priority INTEGER NOT NULL DEFAULT 100,
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK (
        status IN (
            'PENDING',
            'RUNNING',
            'SUCCEEDED',
            'FAILED',
            'DEAD_LETTER',
            'CANCELLED'
        )
    ),
    payload JSONB NOT NULL,
    idempotency_key TEXT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 5,
    next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    locked_at TIMESTAMPTZ NULL,
    locked_by TEXT NULL,
    last_error TEXT NULL,
    result_payload JSONB NULL,
    created_by_user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    finished_at TIMESTAMPTZ NULL
);

-- Partial Unique Index on idempotency_key to prevent duplicate pending/running jobs safely
CREATE UNIQUE INDEX IF NOT EXISTS idx_job_queue_idempotency 
ON job_queue(idempotency_key) 
WHERE idempotency_key IS NOT NULL;

-- Query performance indexes
CREATE INDEX IF NOT EXISTS idx_job_queue_claim 
ON job_queue(status, next_attempt_at, priority);

CREATE INDEX IF NOT EXISTS idx_job_queue_org 
ON job_queue(organization_id, status, next_attempt_at);

CREATE INDEX IF NOT EXISTS idx_job_queue_type 
ON job_queue(job_type, status, next_attempt_at);

CREATE INDEX IF NOT EXISTS idx_job_queue_locked 
ON job_queue(locked_at) 
WHERE status = 'RUNNING';


-- 2. Job Attempts Table
CREATE TABLE IF NOT EXISTS job_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID NOT NULL REFERENCES job_queue(id) ON DELETE CASCADE,
    attempt_number INTEGER NOT NULL,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    finished_at TIMESTAMPTZ NULL,
    status TEXT NOT NULL CHECK (status IN ('RUNNING', 'SUCCEEDED', 'FAILED')),
    worker_id TEXT NULL,
    error_message TEXT NULL,
    result_payload JSONB NULL
);

CREATE INDEX IF NOT EXISTS idx_job_attempts_job 
ON job_attempts(job_id, started_at DESC);

CREATE INDEX IF NOT EXISTS idx_job_attempts_worker 
ON job_attempts(worker_id, started_at DESC);

COMMIT;
