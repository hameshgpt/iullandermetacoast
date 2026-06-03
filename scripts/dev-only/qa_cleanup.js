/**
 * QA Data Cleanup Script
 * 
 * Removes all QA records created by qa_setup.js.
 * Deletes in reverse dependency order to avoid FK violations.
 *
 * Usage: node scripts/dev-only/qa_cleanup.js
 */

const { Pool } = require('pg');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const QA_IDS = {
    org:    'qa000000-0000-0000-0000-000000000001',
    owner:  'qa000000-0000-0000-0000-000000000010',
    agent1: 'qa000000-0000-0000-0000-000000000011',
    agent2: 'qa000000-0000-0000-0000-000000000012',
    agent3: 'qa000000-0000-0000-0000-000000000013',
    client1:'qa000000-0000-0000-0000-000000000021',
    client2:'qa000000-0000-0000-0000-000000000022',
    client3:'qa000000-0000-0000-0000-000000000023',
};

const ALL_USER_IDS = [QA_IDS.owner, QA_IDS.agent1, QA_IDS.agent2, QA_IDS.agent3];
const ALL_CLIENT_IDS = [QA_IDS.client1, QA_IDS.client2, QA_IDS.client3];

async function cleanup() {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // -------------------------------------------------------
        // Pre-cleanup safety check: ensure no real data is linked
        // -------------------------------------------------------
        
        // Check for commissions linked to QA agents
        const { rows: commCheck } = await client.query(
            `SELECT COUNT(*) as cnt FROM policy_commissions WHERE agent_id = ANY($1)`,
            [ALL_USER_IDS]
        );
        if (parseInt(commCheck[0].cnt) > 0) {
            throw new Error(`SAFETY: Found ${commCheck[0].cnt} commission records linked to QA agents. Manual review required before cleanup.`);
        }

        // Check for disbursements linked to QA agents
        const { rows: disbCheck } = await client.query(
            `SELECT COUNT(*) as cnt FROM disbursements WHERE agent_id = ANY($1)`,
            [ALL_USER_IDS]
        );
        if (parseInt(disbCheck[0].cnt) > 0) {
            throw new Error(`SAFETY: Found ${disbCheck[0].cnt} disbursement records linked to QA agents. Manual review required before cleanup.`);
        }

        // -------------------------------------------------------
        // Delete in reverse dependency order
        // -------------------------------------------------------

        // 1. Applications linked to QA clients
        const { rowCount: appCount } = await client.query(
            `DELETE FROM applications WHERE client_id = ANY($1)`,
            [ALL_CLIENT_IDS]
        );
        console.log(`🗑️  Deleted ${appCount || 0} applications`);

        // 2. Clients
        const { rowCount: clientCount } = await client.query(
            `DELETE FROM clients WHERE id = ANY($1)`,
            [ALL_CLIENT_IDS]
        );
        console.log(`🗑️  Deleted ${clientCount || 0} clients`);

        // 3. Audit logs for QA users
        const { rowCount: auditCount } = await client.query(
            `DELETE FROM audit_logs WHERE user_id = ANY($1)`,
            [ALL_USER_IDS]
        );
        console.log(`🗑️  Deleted ${auditCount || 0} audit logs`);

        // 4. Activity logs for QA users
        const { rowCount: activityCount } = await client.query(
            `DELETE FROM activities WHERE user_id = ANY($1)`,
            [ALL_USER_IDS]
        );
        console.log(`🗑️  Deleted ${activityCount || 0} activities`);

        // 5. Agency invites for QA org
        const { rowCount: inviteCount } = await client.query(
            `DELETE FROM agency_invites WHERE organization_id = $1`,
            [QA_IDS.org]
        );
        console.log(`🗑️  Deleted ${inviteCount || 0} agency invites`);

        // 6. Organization memberships
        const { rowCount: memCount } = await client.query(
            `DELETE FROM organization_memberships WHERE user_id = ANY($1)`,
            [ALL_USER_IDS]
        );
        console.log(`🗑️  Deleted ${memCount || 0} organization memberships`);

        // 7. Clear org owner reference before deleting user
        await client.query(
            `UPDATE organizations SET owner_user_id = NULL WHERE id = $1`,
            [QA_IDS.org]
        );

        // 8. Users
        const { rowCount: userCount } = await client.query(
            `DELETE FROM users WHERE id = ANY($1)`,
            [ALL_USER_IDS]
        );
        console.log(`🗑️  Deleted ${userCount || 0} users`);

        // 9. Organization
        const { rowCount: orgCount } = await client.query(
            `DELETE FROM organizations WHERE id = $1`,
            [QA_IDS.org]
        );
        console.log(`🗑️  Deleted ${orgCount || 0} organizations`);

        await client.query('COMMIT');

        console.log('\n========================================');
        console.log('QA CLEANUP COMPLETE');
        console.log('========================================');
        console.log('All QA records removed. No real data was affected.');

    } catch (err) {
        await client.query('ROLLBACK');
        console.error('❌ Cleanup FAILED — rolled back:', err.message);
        throw err;
    } finally {
        client.release();
        await pool.end();
    }
}

cleanup().catch(e => { console.error(e); process.exit(1); });
