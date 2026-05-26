import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const connectionString = (process.env.DATABASE_URL || process.env.POSTGRES_URL)?.trim().replace(/^"|"$/g, '');
const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  const client = await pool.connect();
  try {
    console.log("--- DIALING DIALER MAPPINGS DIAGNOSIS ---");
    
    // Check carrier_did_inventory columns
    const columnsRes = await client.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'carrier_did_inventory'
    `);
    console.log("carrier_did_inventory columns:", columnsRes.rows.map(r => `${r.column_name} (${r.data_type})`));

    // Get a sample of rows from carrier_did_inventory
    const rowsRes = await client.query(`
      SELECT * FROM carrier_did_inventory LIMIT 5
    `);
    console.log("carrier_did_inventory rows sample:", JSON.stringify(rowsRes.rows, null, 2));

    // Let's search if Phase 49 Pilot Carrier is present in carriers table
    const carrierRes = await client.query(`
      SELECT id, name FROM carriers WHERE name LIKE '%Phase 49%' OR name LIKE '%Pilot%'
    `);
    console.log("Phase 49 / Pilot carriers in carriers table:", carrierRes.rows);

    // Let's query paid_media_carrier_aliases for these carriers
    if (carrierRes.rows.length > 0) {
      const ids = carrierRes.rows.map(r => `'${r.id}'`).join(',');
      const aliasRes = await client.query(`
        SELECT * FROM paid_media_carrier_aliases WHERE carrier_id IN (${ids})
      `);
      console.log("Aliases for Phase 49 / Pilot carriers:", aliasRes.rows);
    }

    // Let's inspect carrier_did_inventory to see if there is any row matching did_number_normalized '18773161953'
    const inventoryRes = await client.query(`
      SELECT * FROM carrier_did_inventory WHERE did_number_normalized = '18773161953' OR did_number = '8773161953'
    `);
    console.log("Rows matching 8773161953 in inventory:", inventoryRes.rows);

  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(console.error);
