import { pool } from './lib/db/pool';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function run() {
    try {
        await pool.query('ALTER TABLE operator_repair_actions ALTER COLUMN note SET NOT NULL;');
        console.log('Altered table successfully');
    } finally {
        pool.end();
    }
}
run();
