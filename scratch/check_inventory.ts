import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function run() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    try {
        const res = await pool.query(`SELECT id, carrier_name, did_number, landing_url FROM carrier_did_inventory`);
        console.log(JSON.stringify(res.rows, null, 2));
    } finally {
        await pool.end();
    }
}
run().catch(console.error);
