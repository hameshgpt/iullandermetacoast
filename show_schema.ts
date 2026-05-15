import { pool } from './lib/db/pool';
const dotenv = require('dotenv');
dotenv.config({ path: '.env.local' });

async function run() {
    try {
        let res = await pool.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'system_events'");
        console.log('Columns for system_events:', res.rows.map(r => r.column_name));
    } finally {
        pool.end();
    }
}
run();
