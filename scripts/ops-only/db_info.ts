import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function run() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    try {
        const { rows } = await pool.query(`
            SELECT tablename 
            FROM pg_tables 
            WHERE schemaname = 'public';
        `);
        for (const row of rows) {
            const countRow = await pool.query(`SELECT COUNT(*) FROM "${row.tablename}"`);
            console.log(`Table ${row.tablename}: ${countRow.rows[0].count} rows`);
        }
    } finally {
        await pool.end();
    }
}
run().catch(console.error);
