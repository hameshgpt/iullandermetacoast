import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function run() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    try {
        console.log('--- APPLICATIONS ---');
        const apps = await pool.query(`SELECT * FROM applications LIMIT 1;`);
        console.log(apps.rows[0]);

        console.log('--- CLIENTS ---');
        const clients = await pool.query(`SELECT * FROM clients LIMIT 1;`);
        console.log(clients.rows[0]);
    } finally {
        await pool.end();
    }
}
run().catch(console.error);
