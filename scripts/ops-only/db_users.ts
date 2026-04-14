import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function run() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    try {
        const { rows } = await pool.query(`SELECT id, email, role, first_name, last_name FROM users;`);
        console.table(rows);
    } finally {
        await pool.end();
    }
}
run().catch(console.error);
