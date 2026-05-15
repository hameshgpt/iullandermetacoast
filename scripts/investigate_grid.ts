import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });

async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    const res = await pool.query(`SELECT count(*) as total, count(DISTINCT carrier_name) as distinct_carriers, count(DISTINCT carrier_product_name) as distinct_products FROM ffl_comp_grid`);
    console.log(res.rows[0]);
    await pool.end();
}
run();
