import { pool } from '@/lib/db/pool';

async function cleanup() {
    console.log("=== PHASE 7: CLEANUP ===");
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        // 1. Delete tasks
        const t1 = await client.query("DELETE FROM tasks WHERE description LIKE '%ZZ_BugSweep_%' OR description LIKE '%Test sweep%'");
        console.log(`Deleted ${t1.rowCount} sweep tasks`);

        // 2. Delete clients and cascading dependencies
        // But applications, policies, commissions might have CASCADE delete setup or need manual.
        // Let's delete apps and policies.
        const apps = await client.query("DELETE FROM applications WHERE id IN (SELECT a.id FROM applications a JOIN clients c ON a.client_id = c.id WHERE c.first_name LIKE 'ZZ_BugSweep_%' OR c.last_name LIKE 'ZZ_BugSweep_%')");
        console.log(`Deleted ${apps.rowCount} sweep applications/policies`);
        
        const clients = await client.query("DELETE FROM clients WHERE first_name LIKE 'ZZ_BugSweep_%' OR last_name LIKE 'ZZ_BugSweep_%'");
        console.log(`Deleted ${clients.rowCount} sweep clients`);

        // 3. Carriers & Schedules
        const carriers = await client.query("DELETE FROM carriers WHERE name LIKE 'ZZ_BugSweep_%'");
        console.log(`Deleted ${carriers.rowCount} sweep carriers (and cascading mappings/schedules)`);

        // 4. Users
        const users = await client.query("DELETE FROM users WHERE first_name LIKE 'ZZ_BugSweep_%' OR last_name LIKE 'ZZ_BugSweep_%'");
        console.log(`Deleted ${users.rowCount} sweep users`);

        await client.query('COMMIT');
        console.log("Cleanup complete!");
    } catch (err) {
        await client.query('ROLLBACK');
        console.error("Cleanup failed:", err);
    } finally {
        client.release();
        process.exit(0);
    }
}

cleanup().catch(console.error);
