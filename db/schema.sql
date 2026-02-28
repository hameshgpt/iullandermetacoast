-- Vercel Postgres Schema for Lead Resiliency

CREATE TABLE IF NOT EXISTS leads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    status TEXT NOT NULL CHECK (status IN ('received', 'queued', 'sent', 'failed')),
    attempt_count INT DEFAULT 0,
    last_attempt_at TIMESTAMPTZ NULL,
    last_error TEXT NULL,
    
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    state TEXT NOT NULL,
    age INT NOT NULL,
    booking_reason TEXT NOT NULL,
    investment_accounts TEXT[] NOT NULL,
    appointment_time TIMESTAMPTZ NULL,
    source TEXT DEFAULT 'meta',
    user_agent TEXT NULL,
    ip TEXT NULL,
    
    idempotency_key TEXT UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS lead_deliveries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT now(),
    target TEXT DEFAULT 'vanillasoft',
    request_payload JSONB NOT NULL,
    response_status INT NULL,
    response_body TEXT NULL,
    success BOOLEAN DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
CREATE INDEX IF NOT EXISTS idx_leads_idempotency_key ON leads(idempotency_key);
