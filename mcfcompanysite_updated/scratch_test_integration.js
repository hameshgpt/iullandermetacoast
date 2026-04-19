const { Pool } = require('pg');
const dotenv = require('dotenv');

dotenv.config({ path: '.env.local' });

async function verify() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();
  
  try {
    // We'll mimic the internal repo method manually to make sure it doesn't syntax error with the new query
    const { fetchCommissionsList } = require('./lib/repositories/commissions.repo');
    const res = await fetchCommissionsList(client, { page: 1, pageSize: 50, period: 'ALL_TIME' });
    console.log('--- REPO SUCCESS ---');
    console.log('Total items:', res.items.length);
    if(res.items.length > 0) {
      console.log('Sample Name:', res.items[0].client_first_name);
      console.log('Sample Policy:', res.items[0].policy_number);
    }
    console.log('Summary block:', res.summary);
  } catch (err) {
    console.error(err);
  } finally {
    client.release();
    await pool.end();
  }
}

verify();
