import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });

async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    const res = await pool.query(`SELECT count(*) FROM (SELECT DISTINCT carrier_name, carrier_product_name FROM ffl_comp_grid) as sub`);
    console.log('Distinct Carrier/Product combinations:', res.rows[0].count);
    const res2 = await pool.query(`SELECT count(DISTINCT ffl_contract_level) FROM ffl_comp_grid`);
    console.log('Distinct Levels:', res2.rows[0].count);
    await pool.end();
}
run();
