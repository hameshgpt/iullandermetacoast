import { Pool } from 'pg';
import 'dotenv/config';
import fs from 'fs';
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
async function run() {
    const migration = fs.readFileSync('migrations/047_phase43_audit_hardening.sql', 'utf8');
    const client = await pool.connect();
    try {
        await client.query(migration);
        console.log("Migration applied successfully!");
    } finally {
        client.release();
    }
}
run();
