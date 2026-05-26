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
    console.log("=== STARTING CALL SOURCE REGISTRY DDL MIGRATION ===");
    await client.query('BEGIN');

    // 1. Create call_source_registry table
    console.log("Creating call_source_registry table...");
    await client.query(`
      CREATE TABLE IF NOT EXISTS call_source_registry (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        source_name VARCHAR NOT NULL,
        source_type VARCHAR NOT NULL CHECK (source_type IN (
          'PAID_MEDIA_GOOGLE_ADS', 'PAID_MEDIA_OTHER', 'ORGANIC', 'REFERRAL', 
          'DIRECT_AGENT', 'EXISTING_CLIENT_SERVICE', 'INTERNAL_MCF', 
          'DOWNLINE_OWNED', 'VENDOR_LEAD', 'UNKNOWN_REVIEW'
        )),
        source_system VARCHAR NOT NULL,
        did_number_normalized VARCHAR NOT NULL UNIQUE,
        did_number_e164 VARCHAR NOT NULL,
        did_label VARCHAR,
        call_flow_name VARCHAR,
        queue_name VARCHAR,
        carrier_id UUID REFERENCES carriers(id) ON DELETE SET NULL,
        carrier_name VARCHAR,
        organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
        owner_type VARCHAR NOT NULL CHECK (owner_type IN (
          'META_COAST', 'DOWNLINE_AGENCY', 'AGENT', 'EXTERNAL_VENDOR', 'INTERNAL'
        )),
        owner_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
        acquisition_channel VARCHAR,
        cost_model VARCHAR NOT NULL CHECK (cost_model IN (
          'GOOGLE_ADS', 'MANUAL_COST', 'VENDOR_INVOICE', 'ZERO_COST', 'UNKNOWN'
        )),
        include_in_paid_media_cpa BOOLEAN NOT NULL DEFAULT FALSE,
        include_in_agent_activity BOOLEAN NOT NULL DEFAULT TRUE,
        include_in_close_rate BOOLEAN NOT NULL DEFAULT FALSE,
        effective_start_date DATE NOT NULL,
        effective_end_date DATE,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        notes TEXT,
        created_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
        updated_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    // 2. Create source_cost_imports table
    console.log("Creating source_cost_imports table...");
    await client.query(`
      CREATE TABLE IF NOT EXISTS source_cost_imports (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        source_id UUID NOT NULL REFERENCES call_source_registry(id) ON DELETE CASCADE,
        organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
        vendor_name VARCHAR NOT NULL,
        cost_date DATE NOT NULL,
        cost_amount NUMERIC(10,2) NOT NULL,
        cost_type VARCHAR NOT NULL,
        notes TEXT,
        uploaded_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
        import_batch_id UUID,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    // 3. Alter call_facts table to add registry linkage and source type
    console.log("Altering call_facts table to add registry attribution links...");
    await client.query(`
      ALTER TABLE call_facts 
      ADD COLUMN IF NOT EXISTS call_source_registry_id UUID REFERENCES call_source_registry(id) ON DELETE SET NULL,
      ADD COLUMN IF NOT EXISTS source_type VARCHAR
    `);

    // 4. Create database indexes
    console.log("Creating indexes for source registry queries...");
    await client.query(`CREATE INDEX IF NOT EXISTS idx_call_source_did ON call_source_registry(did_number_normalized)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_call_facts_registry ON call_facts(call_source_registry_id)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_call_facts_source_type ON call_facts(source_type)`);

    // 5. Seed the 13 standard paid-media carrier DIDs
    console.log("Seeding standard paid-media carriers acquisition channels...");
    
    // Fetch carriers to link their correct UUIDs
    const carriersRes = await client.query("SELECT id, name FROM carriers");
    const carriers = carriersRes.rows;

    const findCarrierId = (name: string): string | null => {
      const match = carriers.find(c => 
        c.name.toLowerCase().includes(name.toLowerCase()) || 
        name.toLowerCase().includes(c.name.toLowerCase())
      );
      return match ? match.id : null;
    };

    const seeds = [
      { name: "American General / AIG", search: "AIG", flow: "Call flow American General / A", did: "8886165761" },
      { name: "TruStage", search: "TruStage", flow: "Call flow TruStage", did: "8773161953" },
      { name: "Lincoln Heritage", search: "Lincoln Heritage", flow: "Call flow Lincoln Heritage", did: "8772335309" },
      { name: "Colonial Penn", search: "Colonial Penn", flow: "Call flow Colonial Penn", did: "8885919416" },
      { name: "Foresters", search: "Foresters", flow: "Call flow Foresters", did: "8886123090" },
      { name: "Bankers Life", search: "Bankers Life", flow: "Call flow Bankers Life", did: "8886091086" },
      { name: "Primerica", search: "Primerica", flow: "Call flow Primerica", did: "8886123187" },
      { name: "Pacific Life", search: "Pacific", flow: "Call flow CF - Pacific Life", did: "8006667980" },
      { name: "American Income Life", search: "Income Life", flow: "Call flow American Income Life", did: "8009390140" },
      { name: "Transamerica", search: "Transamerica", flow: "Call flow CF - Trans America", did: "8006834948" },
      { name: "American Amicable", search: "Amicable", flow: "Call flow American Amicable", did: "8889847005" },
      { name: "Liberty Bankers", search: "Liberty Bankers", flow: "Call flow Liberty Bankers", did: "8886012356" },
      { name: "Globe Life", search: "Globe Life", flow: "Call flow Globe Life", did: "8885981369" }
    ];

    for (const seed of seeds) {
      const cId = findCarrierId(seed.search) || findCarrierId(seed.name);
      if (!cId) {
        console.warn(`Could not find carrier ID for seed: ${seed.name}`);
      }

      await client.query(`
        INSERT INTO call_source_registry (
          source_name, source_type, source_system, did_number_normalized, did_number_e164, did_label, 
          call_flow_name, carrier_id, carrier_name, owner_type, cost_model, 
          include_in_paid_media_cpa, include_in_agent_activity, include_in_close_rate, effective_start_date
        ) VALUES (
          $1, 'PAID_MEDIA_GOOGLE_ADS', 'Nextiva / Universal', $2, $3, $4, 
          $5, $6, $7, 'META_COAST', 'GOOGLE_ADS',
          true, true, true, '2026-05-18'
        ) ON CONFLICT (did_number_normalized) DO UPDATE SET 
          carrier_id = EXCLUDED.carrier_id, 
          carrier_name = EXCLUDED.carrier_name,
          include_in_paid_media_cpa = true
      `, [
        seed.name, seed.did, `1${seed.did}`, `DID - ${seed.name} - ${seed.did}`,
        seed.flow, cId, seed.name
      ]);
    }

    await client.query('COMMIT');
    console.log("=== CALL SOURCE REGISTRY DDL MIGRATION COMPLETED SUCCESSFULLY ===");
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
