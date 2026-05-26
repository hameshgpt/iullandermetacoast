import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const connectionString = (process.env.DATABASE_URL || process.env.POSTGRES_URL)?.trim().replace(/^"|"$/g, '');
const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  const client = await pool.connect();
  try {
    console.log("=== STARTING DATABASE SCHEMA MIGRATION ===");
    await client.query('BEGIN');

    // 1. call_import_batches
    console.log("Creating call_import_batches table...");
    await client.query(`
      CREATE TABLE IF NOT EXISTS call_import_batches (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        source_system VARCHAR NOT NULL,
        uploaded_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
        original_filename VARCHAR NOT NULL,
        imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        row_count INT NOT NULL,
        valid_row_count INT NOT NULL,
        invalid_row_count INT NOT NULL,
        duplicate_row_count INT NOT NULL,
        date_min TIMESTAMPTZ NOT NULL,
        date_max TIMESTAMPTZ NOT NULL,
        status VARCHAR NOT NULL DEFAULT 'PREVIEW'
      )
    `);

    // 2. call_import_rows
    console.log("Creating call_import_rows table...");
    await client.query(`
      CREATE TABLE IF NOT EXISTS call_import_rows (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        import_batch_id UUID NOT NULL REFERENCES call_import_batches(id) ON DELETE CASCADE,
        raw_row_json JSONB NOT NULL,
        call_type VARCHAR NOT NULL,
        name VARCHAR,
        time TIMESTAMPTZ NOT NULL,
        duration_seconds DOUBLE PRECISION NOT NULL,
        direction VARCHAR NOT NULL,
        answered VARCHAR NOT NULL,
        state VARCHAR,
        from_phone_raw VARCHAR NOT NULL,
        from_phone_normalized VARCHAR NOT NULL,
        to_raw VARCHAR NOT NULL,
        to_normalized VARCHAR NOT NULL,
        internal VARCHAR NOT NULL,
        external VARCHAR,
        validation_status VARCHAR NOT NULL DEFAULT 'VALID',
        error_message TEXT
      )
    `);

    // 3. agent_dialer_aliases
    console.log("Creating agent_dialer_aliases table...");
    await client.query(`
      CREATE TABLE IF NOT EXISTS agent_dialer_aliases (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
        source_system VARCHAR NOT NULL,
        alias_name VARCHAR NOT NULL UNIQUE,
        phone_or_extension VARCHAR,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
        updated_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    // 4. call_facts
    console.log("Creating call_facts table...");
    await client.query(`
      CREATE TABLE IF NOT EXISTS call_facts (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        source_system VARCHAR NOT NULL,
        import_batch_id UUID NOT NULL REFERENCES call_import_batches(id) ON DELETE CASCADE,
        call_session_key VARCHAR NOT NULL UNIQUE,
        call_date DATE NOT NULL,
        call_start_time TIMESTAMPTZ NOT NULL,
        call_end_time TIMESTAMPTZ NOT NULL,
        from_phone_normalized VARCHAR NOT NULL,
        to_did_normalized VARCHAR NOT NULL,
        did_label VARCHAR,
        carrier_id UUID REFERENCES carriers(id) ON DELETE SET NULL,
        carrier_name VARCHAR,
        queue_name VARCHAR,
        call_flow_name VARCHAR,
        agent_id UUID REFERENCES users(id) ON DELETE SET NULL,
        agent_name_raw VARCHAR,
        agent_match_method VARCHAR,
        organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
        manager_id UUID REFERENCES users(id) ON DELETE SET NULL,
        duration_seconds DOUBLE PRECISION NOT NULL,
        answered BOOLEAN NOT NULL DEFAULT FALSE,
        missed BOOLEAN NOT NULL DEFAULT FALSE,
        abandoned BOOLEAN NOT NULL DEFAULT FALSE,
        is_unique_caller BOOLEAN NOT NULL DEFAULT FALSE,
        is_repeat_call BOOLEAN NOT NULL DEFAULT FALSE,
        is_qualified_call BOOLEAN NOT NULL DEFAULT FALSE,
        qualification_threshold_seconds INT NOT NULL DEFAULT 60,
        call_status VARCHAR NOT NULL DEFAULT 'COMPLETED',
        disposition VARCHAR,
        confidence VARCHAR NOT NULL DEFAULT 'HIGH',
        needs_review BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    // 5. call_spend_allocations
    console.log("Creating call_spend_allocations table...");
    await client.query(`
      CREATE TABLE IF NOT EXISTS call_spend_allocations (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        call_fact_id UUID NOT NULL REFERENCES call_facts(id) ON DELETE CASCADE,
        spend_date DATE NOT NULL,
        carrier_id UUID NOT NULL REFERENCES carriers(id) ON DELETE CASCADE,
        paid_media_campaign_mapping_id UUID REFERENCES paid_media_campaign_mappings(id) ON DELETE CASCADE,
        agent_id UUID REFERENCES users(id) ON DELETE CASCADE,
        organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
        allocated_spend NUMERIC(10,2) NOT NULL,
        allocation_basis VARCHAR NOT NULL DEFAULT 'CALL_SHARE',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    // Create Indexes for performance
    console.log("Creating database indexes...");
    await client.query("CREATE INDEX IF NOT EXISTS idx_call_facts_session ON call_facts(call_session_key)");
    await client.query("CREATE INDEX IF NOT EXISTS idx_call_facts_date ON call_facts(call_date)");
    await client.query("CREATE INDEX IF NOT EXISTS idx_call_facts_agent ON call_facts(agent_id)");
    await client.query("CREATE INDEX IF NOT EXISTS idx_call_facts_org ON call_facts(organization_id)");
    await client.query("CREATE INDEX IF NOT EXISTS idx_call_spend_agent ON call_spend_allocations(agent_id)");
    await client.query("CREATE INDEX IF NOT EXISTS idx_call_spend_date ON call_spend_allocations(spend_date)");

    await client.query('COMMIT');
    console.log("=== SCHEMA MIGRATION COMPLETED SUCCESSFULLY ===");
  } catch (error) {
    if (client) await client.query('ROLLBACK');
    console.error("Migration failed:", error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(console.error);
