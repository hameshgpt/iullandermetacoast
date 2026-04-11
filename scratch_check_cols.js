require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });

async function check() {
    const r1 = await pool.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'activities'");
    console.log("activities:", r1.rows.map(r => r.column_name));
    
    const r2 = await pool.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'tasks'");
    console.log("tasks:", r2.rows.map(r => r.column_name));
    
    process.exit(0);
}
check();
