-- Migration 025: Phase 18 Document Vault

DO $$
DECLARE
    doc_count INTEGER;
BEGIN
    -- 1. Preflight check: Ensure documents table exists, and if it has rows, abort.
    IF EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'documents'
    ) THEN
        EXECUTE 'SELECT COUNT(*) FROM documents' INTO doc_count;
        IF doc_count > 0 THEN
            RAISE EXCEPTION 'Migration aborted: documents table contains % rows. Dropping it would cause data loss.', doc_count;
        END IF;
    END IF;
    
    -- NOTE: Not doing CASCADE here to prevent accidental dropping of dependent views/triggers
    -- that we might not know about. It's safer to just DROP TABLE if it has no dependents.
    -- The prompt said "if the cascade would remove something important... abort".
    -- A simple DROP TABLE without CASCADE will naturally abort if there are dependents!
    DROP TABLE IF EXISTS documents;
END $$;

-- 2. Create documents table
CREATE TABLE documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    uploaded_by UUID NOT NULL REFERENCES users(id),
    
    storage_provider TEXT CHECK (storage_provider IN ('AWS_S3', 'VERCEL_BLOB', 'OTHER')),
    storage_key TEXT NOT NULL,
    file_url TEXT NOT NULL,
    file_name TEXT NOT NULL,
    file_extension TEXT,
    mime_type TEXT,
    file_size_bytes BIGINT,
    
    document_type TEXT CHECK (document_type IN (
        'APPLICATION_DOC',
        'UNDERWRITING_DOC',
        'CARRIER_STATEMENT',
        'PAYMENT_PROOF',
        'COMMISSION_PROOF',
        'STATEMENT_EXPORT',
        'TASK_ATTACHMENT',
        'SCREENSHOT',
        'EMAIL_EXPORT',
        'OTHER'
    )),
    attachment_kind TEXT,
    title TEXT,
    description TEXT,
    tags JSONB,
    
    source TEXT CHECK (source IN ('MANUAL_UPLOAD', 'SYSTEM_GENERATED', 'EMAIL_IMPORT', 'STATEMENT_IMPORT', 'OTHER')) DEFAULT 'MANUAL_UPLOAD',
    content_hash TEXT,
    
    is_archived BOOLEAN NOT NULL DEFAULT false,
    
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for documents
CREATE INDEX idx_documents_org_date ON documents(organization_id, uploaded_at DESC);
CREATE INDEX idx_documents_org_type_date ON documents(organization_id, document_type, uploaded_at DESC);
CREATE INDEX idx_documents_uploader ON documents(uploaded_by, uploaded_at DESC);
CREATE INDEX idx_documents_filename ON documents(file_name);
CREATE INDEX idx_documents_hash ON documents(content_hash) WHERE content_hash IS NOT NULL;

-- 3. Create document_links table
CREATE TABLE document_links (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    linked_entity_type TEXT CHECK (linked_entity_type IN (
        'APPLICATION',
        'POLICY',
        'POLICY_COMMISSION',
        'PRODUCER_STATEMENT',
        'AGENCY_STATEMENT',
        'TASK',
        'ORGANIZATION',
        'USER'
    )),
    linked_entity_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Ensure multi-linking duplicates are rejected at the DB level
    CONSTRAINT uq_document_link UNIQUE(document_id, linked_entity_type, linked_entity_id)
);

-- Indexes for document_links
CREATE INDEX idx_doc_links_entity ON document_links(linked_entity_type, linked_entity_id);
CREATE INDEX idx_doc_links_doc ON document_links(document_id);
