const { pool } = require('./lib/db/pool');

async function run() {
  try {
    console.log("Migrating DB...");
    await pool.query(`ALTER TABLE policy_commissions ADD COLUMN IF NOT EXISTS agent_payout_class VARCHAR(50);`);
    
    await pool.query(`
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
    
    await pool.query(`
      ALTER TABLE policy_commissions 
      ADD CONSTRAINT chk_payout_class CHECK (agent_payout_class IN ('STANDARD', 'GRADED', 'GI', 'UNKNOWN'));
    `);
    console.log("Migration complete.");
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}
run();
