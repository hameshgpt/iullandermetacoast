CREATE TABLE IF NOT EXISTS public.book_watchlists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    entity_type TEXT NOT NULL CHECK (entity_type IN ('CARRIER', 'ORG', 'MANAGER', 'AGENT')),
    entity_id UUID NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id, entity_type, entity_id)
);

CREATE INDEX IF NOT EXISTS idx_book_watchlists_user_id ON public.book_watchlists(user_id);
CREATE INDEX IF NOT EXISTS idx_book_watchlists_entity ON public.book_watchlists(entity_type, entity_id);

CREATE TABLE IF NOT EXISTS public.book_decision_notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id UUID NOT NULL REFERENCES public.users(id),
    target_type TEXT NOT NULL CHECK (target_type IN ('ALERT', 'ENTITY')),
    alert_id UUID NULL REFERENCES public.book_intelligence_alerts(id) ON DELETE CASCADE,
    entity_type TEXT NULL CHECK (entity_type IN ('CARRIER', 'ORG', 'MANAGER', 'AGENT')),
    entity_id UUID NULL,
    note TEXT NOT NULL CHECK (length(trim(note)) > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NULL,
    deleted_at TIMESTAMPTZ NULL,

    CHECK (
        (target_type = 'ALERT' AND alert_id IS NOT NULL AND entity_type IS NULL AND entity_id IS NULL)
        OR
        (target_type = 'ENTITY' AND alert_id IS NULL AND entity_type IS NOT NULL AND entity_id IS NOT NULL)
    )
);

CREATE INDEX IF NOT EXISTS idx_book_decision_notes_alert ON public.book_decision_notes(alert_id) WHERE target_type = 'ALERT' AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_book_decision_notes_entity ON public.book_decision_notes(entity_type, entity_id) WHERE target_type = 'ENTITY' AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_book_decision_notes_created_at ON public.book_decision_notes(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_book_decision_notes_author ON public.book_decision_notes(author_id, created_at DESC);
