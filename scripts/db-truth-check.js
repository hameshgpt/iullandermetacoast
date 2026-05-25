const { Pool } = require('pg');
require('dotenv').config();

if (!process.env.DATABASE_URL) { console.error('DATABASE_URL env var required'); process.exit(1); }

const directPool = new Pool({ connectionString: process.env.DATABASE_URL });

async function run() {
    try {
        const client = await directPool.connect();
        
        const q1 = await client.query(`SELECT COUNT(*) as count FROM policy_commissions WHERE agent_commission_amount IS NOT NULL;`);
        console.log(`- Rows with agent_commission_amount IS NOT NULL: ${q1.rows[0].count}`);
        
        const q2 = await client.query(`SELECT COUNT(*) as count FROM policy_commissions WHERE comp_status = 'NEEDS_REVIEW';`);
        console.log(`- Rows with comp_status = 'NEEDS_REVIEW': ${q2.rows[0].count}`);
        
        const q3 = await client.query(`SELECT COUNT(*) as count FROM policy_commissions WHERE estimated_commission IS NOT NULL;`);
        console.log(`- Rows with estimated_commission IS NOT NULL: ${q3.rows[0].count}`);
        
        const q4 = await client.query(`SELECT created_at, agent_commission_amount, estimated_commission FROM policy_commissions ORDER BY created_at DESC LIMIT 5;`);
        console.log(`- Most recent 5 records populated:`);
        console.table(q4.rows);
        
        client.release();
    } catch (e) {
        console.error(e);
    } finally {
        directPool.end();
    }
}
run();
