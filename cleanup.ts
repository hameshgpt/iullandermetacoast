import { pool } from './lib/db/pool';

async function run() {
    const { rows } = await pool.query(`SELECT id FROM users WHERE email = 'testjob211@example.com'`);
    if (rows.length > 0) {
        const id = rows[0].id;
        await pool.query('DELETE FROM job_queue');
        await pool.query('DELETE FROM digest_delivery_log WHERE user_id = $1', [id]);
        await pool.query('DELETE FROM communications WHERE created_by_user_id = $1', [id]);
        await pool.query('DELETE FROM organization_memberships WHERE user_id = $1', [id]);
        await pool.query('DELETE FROM users WHERE id = $1', [id]);
    }
    await pool.query(`DELETE FROM organizations WHERE name = 'Phase21.1 Org'`);
    console.log("Cleanup done");
    process.exit(0);
}
run();
