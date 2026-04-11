const { Pool } = require('pg');
require('dotenv').config({ path: '.env.local' });

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function migrate() {
    try {
        console.log("Migrating agent_payout_class semantic binding...");
        
        console.log("1. Add nullable column...");
        await pool.query(`ALTER TABLE policy_commissions ADD COLUMN IF NOT EXISTS agent_payout_class TEXT;`);
        
        console.log("2. Backfill existing compensation blocks...");
        const result = await pool.query(`
            UPDATE policy_commissions 
            SET agent_payout_class = 
                CASE 
                    WHEN agent_commission_percent = 35 THEN 'STANDARD' 
                    WHEN agent_commission_percent = 25 THEN 'GRADED' 
                    WHEN agent_commission_percent = 20 THEN 'GI' 
                    ELSE 'UNKNOWN' 
                END
            WHERE agent_payout_class IS NULL;
        `);
        console.log(`Updated ${result.rowCount} rows.`);

        console.log("3. Add Constraint...");
        // Check if constraint exists natively before drop/add
        await pool.query(`ALTER TABLE policy_commissions DROP CONSTRAINT IF EXISTS chk_payout_class`);
        await pool.query(`
            ALTER TABLE policy_commissions 
            ADD CONSTRAINT chk_payout_class CHECK (agent_payout_class IN ('STANDARD', 'GRADED', 'GI', 'UNKNOWN'));
        `);

        // Check counts
        const cnt = await pool.query(`SELECT agent_payout_class, COUNT(*) as c FROM policy_commissions GROUP BY agent_payout_class;`);
        console.log("Current Rows by Payout Class:");
        console.table(cnt.rows);

        console.log("Done.");
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

migrate();
