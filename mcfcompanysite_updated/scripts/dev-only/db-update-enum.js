require('dotenv').config({ path: '.env.production.local' });
const { Client } = require('pg');

async function run() {
  const client = new Client({ connectionString: process.env.POSTGRES_URL, ssl: { rejectUnauthorized: false } });
  try {
    await client.connect();
    
    // Postgres requires ALTER TYPE ADD VALUE to be run sequentially and outside of a transaction block
    // Or just run each one
    const valuesToAdd = ['IN_FORCE', 'CANCELLED', 'DECLINED', 'CHARGEBACK', 'PENDING'];
    for (const val of valuesToAdd) {
        try {
            await client.query(`ALTER TYPE policy_status ADD VALUE IF NOT EXISTS '${val}';`);
            console.log(`Added enum value ${val}`);
        } catch (e) {
            console.log(`Could not add enum value ${val}:`, e.message);
        }
    }
    console.log("Enum values updated!");
  } catch (e) {
      console.error("DB Error:", e);
  } finally {
    await client.end();
  }
}
run();
