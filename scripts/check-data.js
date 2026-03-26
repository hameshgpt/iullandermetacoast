const { Pool } = require('pg');
require('dotenv').config({ path: '.env.local' });
require('dotenv').config({ path: '.env.production.local' });

async function check() {
    const pool = new Pool({
        connectionString: process.env.POSTGRES_URL || process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false }
    });

    try {
        const tables = [
            'users', 'clients', 'applications', 'policies', 'policy_commissions',
            'leads', 'recruiting_candidates', 'agent_applications',
            'activities', 'audit_logs', 'notifications', 'achievements',
            'carriers'
        ];

        for (const table of tables) {
            try {
                const res = await pool.query(`SELECT COUNT(*) FROM ${table}`);
                console.log(`${table}: ${res.rows[0].count}`);
                
                if (parseInt(res.rows[0].count) > 0 && table !== 'carriers') {
                    const sample = await pool.query(`SELECT * FROM ${table} LIMIT 1`);
                    console.log(`  Sample ${table} id:`, sample.rows[0].id || sample.rows[0].email || 'N/A');
                }
            } catch (e) {
                console.log(`${table}: ERROR ${e.message}`);
            }
        }
    } catch (e) {
        console.error('Error:', e);
    } finally {
        await pool.end();
    }
}
check();
