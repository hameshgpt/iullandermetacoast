const { Client } = require('pg');
require('dotenv').config({ path: '.env.local' });

async function run() {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  try {
    const res = await c.query(`
      INSERT INTO leads (
          first_name, last_name, email, phone, state, savings_range, 
          status, raw_source_data
      ) VALUES (
          $1, $2, $3, $4, $5, $6,
          'NEW', $7
      ) RETURNING *
    `, ['Test', 'Ingress', 'ingr4@test.com', '+15555555555', null, null, JSON.stringify({utm_campaign:'test_campaign_audit'})]);
    console.log('Success!', res.rows[0]);
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await c.end();
  }
}

run();
