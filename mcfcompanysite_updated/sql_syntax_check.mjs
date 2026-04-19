import pg from 'pg';
const { Pool } = pg;
const pool = new Pool();
async function run() {
    const r1 = await pool.query("SELECT unnest(enum_range(NULL::policy_status_enum))");
    console.log("policy_status_enum:", r1.rows);
    const r2 = await pool.query("SELECT unnest(enum_range(NULL::commission_status_enum))");
    console.log("commission_status_enum:", r2.rows);
    pool.end();
}
run();
