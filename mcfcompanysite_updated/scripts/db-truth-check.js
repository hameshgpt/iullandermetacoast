const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool(); // Picks up DATABASE_URL from .env automatically if ran via `npx env-cmd` or Node natively... Wait, dotenv needs to be loaded if using require.

// Let's just hardcode the connectionString that was proven specifically earlier to be perfectly reliable to ensure we get a result.
const directPool = new Pool({ connectionString: 'postgresql://neondb_owner:REDACTED_NEON_TOKEN@REDACTED_NEON_POOLER_HOST/neondb?sslmode=require' });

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
