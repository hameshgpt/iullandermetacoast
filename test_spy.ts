import { pool } from './lib/db/pool';
async function run() {
    try {
        const { rows } = await pool.query(`SELECT context, created_at FROM audit_logs WHERE action = 'DASHBOARD_CRASH' ORDER BY created_at DESC LIMIT 5`);
        console.log(rows);
    } finally {
        await pool.end();
    }
}
run();
