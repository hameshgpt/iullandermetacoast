require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');
const fs = require('fs');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function migrate() {
    const client = await pool.connect();
    try {
        console.log("Reading migration file...");
        const sql = fs.readFileSync('migrations/010_backfill_operational_data.sql', 'utf8');
        
        await client.query('BEGIN');
        console.log("Executing Phase 4 migration...");
        await client.query(sql);
        await client.query('COMMIT');
        
        console.log("MIGRATION COMPLETE");
    } catch(e) {
        await client.query('ROLLBACK');
        console.error("MIGRATION FAILED", e);
    } finally {
        client.release();
        process.exit(0);
    }
}
migrate();
