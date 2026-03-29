const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: '.env.production.local' });

async function migrate() {
    const pool = new Pool({
        connectionString: process.env.POSTGRES_URL,
        ssl: { rejectUnauthorized: false }
    });

    try {
        console.log('--- RECONCILING PRODUCTION SCHEMA DRIFT ---');
        const files = [
            'db/comp_engine_schema.sql',
            'db/05_compensation_versioning.sql',
            'db/08_tasks.sql',
            'db/10_automation.sql',
            'db/11_hardening_indexes.sql'
        ];

        for (const file of files) {
            const sql = fs.readFileSync(path.join(process.cwd(), file), 'utf8');
            console.log(`Executing ${file}...`);
            await pool.query(sql);
            console.log(`✅ ${file} applied.`);
        }

        console.log('\n--- VERIFYING SCHEMA ---');
        // specifically verify policy_commissions and agency_gross_commission
        const res = await pool.query(`
            SELECT column_name, data_type 
            FROM information_schema.columns 
            WHERE table_name = 'policy_commissions'
        `);
        console.log('policy_commissions columns:', res.rows.map(r => r.column_name).join(', '));
        if (res.rows.find(r => r.column_name === 'agency_gross_commission')) {
            console.log('✅ agency_gross_commission natively confirmed.');
        } else {
            console.log('❌ ERROR: agency_gross_commission missing!');
        }

        // Drop agency_gross if it accidentally exists to prevent naming conflict drift
        try {
            await pool.query(`ALTER TABLE policy_commissions DROP COLUMN IF EXISTS agency_gross`);
            console.log('✅ Dropped any potential agency_gross conflicts.');
        } catch(e) {}

    } catch (e) {
        console.error('Fatal Migration Error:', e);
    } finally {
        await pool.end();
    }
}
migrate();
