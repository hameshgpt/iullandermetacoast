require('dotenv').config({ path: '.env.production.local' });
const { Client } = require('pg');

async function run() {
  const client = new Client({ connectionString: process.env.POSTGRES_URL, ssl: { rejectUnauthorized: false } });
  try {
    await client.connect();
    const tables = ['users', 'clients', 'applications', 'policies', 'commissions', 'recruiting_candidates'];
    for (const dbtable of tables) {
        const res = await client.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = $1;", [dbtable]);
        console.log(`\nTable: ${dbtable}`);
        if(res.rows.length === 0) console.log('  (table not found or empty)');
        res.rows.forEach(r => console.log(`  ${r.column_name}: ${r.data_type}`));
    }
  } catch (e) {
      console.error("DB Error:", e);
  } finally {
    await client.end();
  }
}
run();
