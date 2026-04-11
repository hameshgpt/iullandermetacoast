const { sql } = require('@vercel/postgres');
const dotenv = require('dotenv');
dotenv.config({ path: '.env.local' });

async function run() {
  try {
    const { rows } = await sql`SELECT * FROM carrier_product_mapping ORDER BY carrier, product`;
    console.log(JSON.stringify(rows, null, 2));
  } catch (err) {
    console.error(err);
  }
}
run();
