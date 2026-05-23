import { pool } from '../lib/db/pool';

async function runCleanup() {
    console.log("Running Phase 55 Cleanup...");
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // Find the specific test agent
        const { rows } = await client.query(`SELECT u.id, om.organization_id FROM users u JOIN organization_memberships om ON u.id = om.user_id WHERE email = 'test_agent_1779020834172@metacoast.com'`);
        
        if (rows.length > 0) {
            const agent = rows[0];
            console.log(`Found Test Agent: ${agent.id}. Disabling...`);
            
            // Suspend
            await client.query(`UPDATE users SET status = 'SUSPENDED', is_active = false, session_version = session_version + 1 WHERE id = $1`, [agent.id]);
            
            // Deactivate memberships
            await client.query(`UPDATE organization_memberships SET is_active = false WHERE user_id = $1`, [agent.id]);
            
            // End comp rules
            await client.query(`
                UPDATE organization_user_comp_rules
                SET effective_end_date = CURRENT_DATE
                WHERE user_id = $1 AND effective_end_date IS NULL
            `, [agent.id]);
            
            console.log("✅ Test agent suspended, sessions revoked, comp rules ended.");
        } else {
            console.log("Test agent not found, might already be cleaned up.");
        }

        await client.query('COMMIT');
        
    } catch (e) {
        await client.query('ROLLBACK');
        console.error("Cleanup failed:", e);
    } finally {
        client.release();
    }
}

runCleanup().then(() => process.exit(0));
