require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');
const fs = require('fs');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function verify() {
    const tables = [
        'leads',
        'clients',
        'applications',
        'policies',
        'policy_commissions',
        'agent_paid_media_facts',
        'agent_paid_media_intelligence'
    ];
    const client = await pool.connect();
    try {
        console.log("Verifying Phase 4 nullity...");
        for (const table of tables) {
            const res = await client.query(`SELECT COUNT(*) as cnt FROM ${table} WHERE organization_id IS NULL`);
            console.log(`- ${table} NULL organization_id count: ${res.rows[0].cnt}`);
            if (parseInt(res.rows[0].cnt) > 0) {
                console.error(`ERROR: Found nulls in ${table}`);
            }
        }
        console.log("VERIFICATION COMPLETE");
    } catch(e) {
        console.error("VERIFICATION FAILED", e);
    } finally {
        client.release();
        process.exit(0);
    }
}
verify();
