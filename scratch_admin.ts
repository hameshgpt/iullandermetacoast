import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });
import { Pool } from 'pg';

async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    
    const { rows } = await pool.query(`SELECT id, role, organization_id FROM users WHERE role = 'ADMIN' LIMIT 1`);
    console.log(rows);
    
    const adminId = rows[0]?.id;
    if (adminId) {
        const { rows: mems } = await pool.query(`SELECT * FROM organization_memberships WHERE user_id = $1`, [adminId]);
        console.log(mems);
    }

    await pool.end();
}
run();
