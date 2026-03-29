import { pool } from '../lib/db/pool';

async function verifyDataIntegrity() {
    console.log('--- STARTING PHASE 5 DATA INTEGRITY AUDIT ---');
    const client = await pool.connect();

    try {
        // 1. Orphaned Tasks
        const nullAssignedTasks = await client.query(`
            SELECT COUNT(*) as count FROM system_tasks 
            WHERE assigned_to_user_id IS NOT NULL 
              AND assigned_to_user_id NOT IN (SELECT id FROM users)
        `);
        console.log(`[Task Check] Orphaned Assigned Tasks (Invalid Users): ${nullAssignedTasks.rows[0].count}`);

        // 2. Orphaned Notifications
        const nullNotify = await client.query(`
            SELECT COUNT(*) as count FROM system_notifications 
            WHERE user_id NOT IN (SELECT id FROM users)
        `);
        console.log(`[Notification Check] Orphaned Notifications: ${nullNotify.rows[0].count}`);

        // 3. Null Financial Check
        const nullFinancials = await client.query(`
            SELECT COUNT(*) as count FROM policy_commissions 
            WHERE mapping_failed = false 
              AND comp_status != 'CALCULATED' 
              AND mapped_agency_commission_rate IS NULL
        `);
        console.log(`[Compliance Check] Resolved Commissions with Null Rates: ${nullFinancials.rows[0].count}`);

        // 4. Invalid Link States
        const badTasks = await client.query(`
            SELECT COUNT(*) as count FROM system_tasks 
            WHERE linked_entity_type = 'POLICY_COMMISSION' 
              AND linked_entity_id NOT IN (SELECT id::text FROM policy_commissions)
        `);
        console.log(`[Link Check] Tasks linked to missing Commissions: ${badTasks.rows[0].count}`);

        // 5. Automation Log Duplicates
        // Postgres enforces UNIQUE index, but we check if we caught any duplicate logic attempts passively.
        const dupes = await client.query(`
            SELECT rule_name, linked_entity_type, linked_entity_id, period_key, COUNT(*)
            FROM automation_logs
            GROUP BY rule_name, linked_entity_type, linked_entity_id, period_key
            HAVING COUNT(*) > 1
        `);
        console.log(`[Idempotency Check] Automation Duplicate Violations: ${dupes.rows.length}`);

        console.log('--- INTEGRITY AUDIT COMPLETE ---');
    } finally {
        client.release();
        process.exit(0);
    }
}

verifyDataIntegrity().catch(console.error);
