-- Phase 18.1: Universal Search Scale Hardening

DO $$
BEGIN
    -- Safely attempt to create pg_trgm. If it fails, we want the migration to completely halt.
    -- (Standard Postgres throws an error if it fails to create an extension due to missing files or permissions).
    CREATE EXTENSION IF NOT EXISTS pg_trgm;
EXCEPTION
    WHEN OTHERS THEN
        RAISE EXCEPTION 'CRITICAL: Failed to create pg_trgm extension. This is required for scalable Universal Search. Check DB permissions or available extensions.';
END $$;

-- 1. Documents Indexes
CREATE INDEX IF NOT EXISTS idx_documents_search_file_name ON documents USING gin (file_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_documents_search_title ON documents USING gin (title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_documents_org_created ON documents(organization_id, uploaded_at DESC);

-- 2. Tasks Indexes
CREATE INDEX IF NOT EXISTS idx_tasks_search_title ON tasks USING gin (title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_tasks_search_desc ON tasks USING gin (description gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_tasks_org_created ON tasks(organization_id, created_at DESC);

-- 3. Applications Indexes
CREATE INDEX IF NOT EXISTS idx_applications_search_status ON applications(status);
CREATE INDEX IF NOT EXISTS idx_applications_org_created ON applications(organization_id, created_at DESC);

-- 4. Leads Indexes
CREATE INDEX IF NOT EXISTS idx_leads_search_first ON leads USING gin (first_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_leads_search_last ON leads USING gin (last_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_leads_search_email ON leads USING gin (email gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_leads_search_phone ON leads USING gin (phone gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_leads_org_created ON leads(organization_id, created_at DESC);

-- 5. Clients Indexes
CREATE INDEX IF NOT EXISTS idx_clients_search_first ON clients USING gin (first_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_clients_search_last ON clients USING gin (last_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_clients_search_email ON clients USING gin (email gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_clients_search_phone ON clients USING gin (phone gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_clients_org_created ON clients(organization_id, created_at DESC);


