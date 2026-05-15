require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');

async function run() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    try {
        await pool.query(`ALTER TABLE public.compensation_review_actions ADD CONSTRAINT chk_action_type CHECK (action_type IN ('RECALCULATED', 'DISMISSED'));`);
        await pool.query(`ALTER TABLE public.compensation_review_actions ADD CONSTRAINT chk_resolution_status CHECK (resolution_status IN ('CALCULATED', 'NEEDS_REVIEW', 'UNKNOWN', 'ERROR'));`);
        console.log("Constraints applied successfully.");
    } catch (e) {
        console.error("Error applying constraints:", e.message);
    } finally {
        await pool.end();
    }
}
run();
