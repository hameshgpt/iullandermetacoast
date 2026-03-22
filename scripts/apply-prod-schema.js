const { Pool } = require('pg');
require('dotenv').config({ path: '.env.production.local' });

async function migrate() {
    const pool = new Pool({
        connectionString: process.env.POSTGRES_URL,
        ssl: { rejectUnauthorized: false }
    });

    try {
        console.log('--- STARTING PROD MIGRATION ---');
        
        // 1. Alter Enum
        console.log('Altering application_status ENUM...');
        await pool.query(`ALTER TYPE application_status ADD VALUE IF NOT EXISTS 'CANCELLED'`);
        console.log('✅ application_status enum patched.');

        // 2. Add stage to recruiting_candidates
        console.log('Patching recruiting_candidates...');
        await pool.query(`ALTER TABLE recruiting_candidates ADD COLUMN IF NOT EXISTS stage VARCHAR(50) DEFAULT 'NEW'`);
        console.log('✅ recruiting_candidates.stage patched.');

        // 3. Add source_lead_id to clients
        console.log('Patching clients...');
        await pool.query(`ALTER TABLE clients ADD COLUMN IF NOT EXISTS source_lead_id UUID REFERENCES lead_sources(id) ON DELETE SET NULL`);
        console.log('✅ clients.source_lead_id patched.');

        // 4. Add product_type to policies
        console.log('Patching policies...');
        await pool.query(`ALTER TABLE policies ADD COLUMN IF NOT EXISTS product_type VARCHAR(50)`);
        console.log('✅ policies.product_type patched.');

        console.log('--- PROD SCHEMA PARITY ACHIEVED ---');
    } catch (e) {
        console.error('Fatal Migration Error:', e);
    } finally {
        await pool.end();
    }
}
migrate();
