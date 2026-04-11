require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function migrate() {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        console.log("1. Setting Default to UNKNOWN...");
        await client.query(`
            ALTER TABLE policy_commissions
            ALTER COLUMN agent_payout_class SET DEFAULT 'UNKNOWN';
        `);

        console.log("2. Backfilling NULLs to UNKNOWN...");
        const res1 = await client.query(`
            UPDATE policy_commissions
            SET agent_payout_class = 'UNKNOWN'
            WHERE agent_payout_class IS NULL;
        `);
        console.log(`-> Backfilled ${res1.rowCount} rows.`);

        console.log("3. Fixing strict legacy invariants on UNKNOWN calculated rows...");
        const res2 = await client.query(`
            UPDATE policy_commissions
            SET comp_status = 'NEEDS_REVIEW',
                agent_commission_percent = 0,
                agent_advance_months = 0,
                agent_commission_amount = NULL
            WHERE NOT (
                (agent_payout_class = 'STANDARD' AND agent_commission_percent = 35 AND agent_advance_months = 9) OR
                (agent_payout_class = 'GRADED' AND agent_commission_percent = 25 AND agent_advance_months = 9) OR
                (agent_payout_class = 'GI' AND agent_commission_percent = 20 AND agent_advance_months = 9) OR
                (agent_payout_class = 'UNKNOWN' AND comp_status = 'NEEDS_REVIEW' AND COALESCE(agent_commission_percent, 0) = 0 AND COALESCE(agent_advance_months, 0) = 0 AND agent_commission_amount IS NULL)
            );
        `);
        console.log(`-> Cleaned ${res2.rowCount} legacy rows.`);

        console.log("4. Setting column NOT NULL...");
        await client.query(`
            ALTER TABLE policy_commissions
            ALTER COLUMN agent_payout_class SET NOT NULL;
        `);

        console.log("5. Adding Constraint Math Match NOT VALID...");
        await client.query(`
            ALTER TABLE policy_commissions
            ADD CONSTRAINT agent_payout_class_math_check
            CHECK (
              (agent_payout_class = 'STANDARD' AND agent_commission_percent = 35 AND agent_advance_months = 9) OR
              (agent_payout_class = 'GRADED' AND agent_commission_percent = 25 AND agent_advance_months = 9) OR
              (agent_payout_class = 'GI' AND agent_commission_percent = 20 AND agent_advance_months = 9) OR
              (agent_payout_class = 'UNKNOWN'
               AND comp_status = 'NEEDS_REVIEW'
               AND COALESCE(agent_commission_percent, 0) = 0
               AND COALESCE(agent_advance_months, 0) = 0
               AND agent_commission_amount IS NULL)
            ) NOT VALID;
        `);

        console.log("6. Validating Constraint...");
        await client.query(`
            ALTER TABLE policy_commissions
            VALIDATE CONSTRAINT agent_payout_class_math_check;
        `);
        
        await client.query('COMMIT');
        console.log("MIGRATION COMPLETE");
    } catch(e) {
        await client.query('ROLLBACK');
        console.error("MIGRATION FAILED", e);
    } finally {
        client.release();
        process.exit(0);
    }
}
migrate();
