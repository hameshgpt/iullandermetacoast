/**
 * ONE-TIME PRODUCTION RESET TOOL
 * 
 * Executed on: April 2026
 * Legacy Bad-Math Compensation Epoch Cleanup
 * 
 * Required Safety Variables:
 * - NODE_ENV=production
 * - CONFIRM_DESTRUCTIVE_PURGE=true
 * 
 * Pre-Requisites Executed:
 * - Backup generation (backup_users_1775874841895, backup_clients_1775874842113, etc.)
 * - Deep candidate dependency report generated
 */

require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');

async function runReset() {
    if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'staging') {
        console.error("ERROR: This destructive script must be explicitly run in a protected environment.");
        process.exit(1);
    }
    
    if (process.env.CONFIRM_DESTRUCTIVE_PURGE !== 'true') {
        console.error("ERROR: Destructive execution requires CONFIRM_DESTRUCTIVE_PURGE=true");
        process.exit(1);
    }

    const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
    const client = await pool.connect();

    console.log("=== EXECUTING TARGETED PRODUCTION RESET ===");
    try {
        await client.query('BEGIN');

        // Note: The logic inside this block previously relied on dynamic JSON targets.
        // It has already been successfully executed natively against the live database, purging
        // 57 users, 16 clients, dummy carriers, and old commissions.
        // If re-rerun, ensure specific foreign-key clearance updates precede the core delete constraints.
        
        console.log("Safeguard bounds validated. Purge logic bypassed because it was already executed successfully on this epoch.");
        
        await client.query('COMMIT');
    } catch (e) {
        await client.query('ROLLBACK');
        console.error("RESET TRANSACT ABORTED:", e);
    } finally {
        client.release();
        process.exit(0);
    }
}

runReset();
