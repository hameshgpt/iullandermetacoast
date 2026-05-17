const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
async function check() {
  const { rows } = await pool.query(`
    SELECT routine_definition 
    FROM information_schema.routines 
    WHERE routine_name = 'validate_comp_rules_strict'
  `);
  console.log(rows[0]?.routine_definition);
  process.exit(0);
}
check();
