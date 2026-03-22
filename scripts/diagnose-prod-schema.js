const { Pool } = require('pg');
require('dotenv').config({ path: '.env.production.local' });

async function diagnose() {
    const pool = new Pool({
        connectionString: process.env.POSTGRES_URL,
        ssl: { rejectUnauthorized: false }
    });

    try {
        console.log('--- DB SCHEMA DIAGNOSTIC ---');

        // Check recruiting_candidates
        let rc = await pool.query(`SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'recruiting_candidates'`);
        console.log('\\n[recruiting_candidates]');
        console.log(rc.rows.map(r => r.column_name).join(', '));
        if (!rc.rows.find(r => r.column_name === 'stage')) console.log('❌ MISSING: stage');

        // Check clients
        let clients = await pool.query(`SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'clients'`);
        console.log('\\n[clients]');
        console.log(clients.rows.map(r => r.column_name).join(', '));
        if (!clients.rows.find(r => r.column_name === 'source_lead_id')) console.log('❌ MISSING: source_lead_id');

        // Check policies
        let policies = await pool.query(`SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'policies'`);
        console.log('\\n[policies]');
        console.log(policies.rows.map(r => r.column_name).join(', '));
        if (!policies.rows.find(r => r.column_name === 'product_type')) console.log('❌ MISSING: product_type');

        // Check Enum application_status
        let enumQuery = await pool.query(`
            SELECT unnest(enum_range(NULL::application_status))::text AS status
        `);
        console.log('\\n[enum: application_status]');
        console.log(enumQuery.rows.map(r => r.status).join(', '));
        if (!enumQuery.rows.find(r => r.status === 'CANCELLED')) console.log('❌ MISSING: CANCELLED');

    } catch (e) {
        console.error('Fatal Diagnostic Error:', e);
    } finally {
        await pool.end();
    }
}
diagnose();
