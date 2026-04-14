const { Client } = require('pg');
const dotenv = require('dotenv');

dotenv.config({ path: '.env.local' });

async function verify() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  
  try {
    const apps = await client.query("SELECT enumlabel FROM pg_enum e JOIN pg_type t ON e.enumtypid = t.oid WHERE t.typname = 'application_status'");
    console.log('Valid App Statuses:', apps.rows.map(r => r.enumlabel));
    
    const pols = await client.query("SELECT enumlabel FROM pg_enum e JOIN pg_type t ON e.enumtypid = t.oid WHERE t.typname = 'policy_status'");
    console.log('Valid Pol Statuses:', pols.rows.map(r => r.enumlabel));
    
    const coms = await client.query("SELECT enumlabel FROM pg_enum e JOIN pg_type t ON e.enumtypid = t.oid WHERE t.typname = 'commission_status'");
    console.log('Valid Com Statuses:', coms.rows.map(r => r.enumlabel));
  } catch (err) {
    console.error(err);
  } finally {
    await client.end();
  }
}

verify();
