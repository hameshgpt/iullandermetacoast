import { pool } from './lib/db/pool';
const dotenv = require('dotenv');
dotenv.config({ path: '.env.local' });

async function run() {
    try {
        await pool.query("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = current_database() AND pid <> pg_backend_pid() AND state = 'idle in transaction'");
        console.log('Terminated idle transactions');
    } finally {
        pool.end();
    }
}
run();
