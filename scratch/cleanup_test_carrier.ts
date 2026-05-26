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
    console.log("=== CLEANING UP TEST CARRIER ===");
    await client.query('BEGIN');

    // 1. Deactivate or delete Test Carrier in carrier_did_inventory
    const delInventory = await client.query(`
      DELETE FROM carrier_did_inventory 
      WHERE carrier_name = 'Test Carrier' 
         OR carrier_name = 'Test'
      RETURNING *
    `);
    console.log(`Deleted ${delInventory.rowCount} test rows from carrier_did_inventory.`);

    // 2. Delete Test Carrier in carriers table if it exists
    const delCarrier = await client.query(`
      DELETE FROM carriers 
      WHERE name = 'Test Carrier' 
         OR name = 'Test'
      RETURNING *
    `);
    console.log(`Deleted ${delCarrier.rowCount} test rows from carriers.`);

    await client.query('COMMIT');
    console.log("Test carrier cleanup committed successfully!");

    // 3. Verification checks
    console.log("\n=== RUNNING VERIFICATIONS ===");
    
    // Check active test carriers count
    const activeTestCarriers = await client.query(`
        SELECT COUNT(*) as count 
        FROM carrier_did_inventory 
        WHERE (carrier_name = 'Test Carrier' OR carrier_name = 'Test') 
          AND is_active = true
    `);
    console.log(`Active test carriers count: ${activeTestCarriers.rows[0].count}`);

    // Check duplicate active DID collisions
    const collisions = await client.query(`
        SELECT did_number_normalized, COUNT(*) as count
        FROM carrier_did_inventory
        WHERE is_active = true
        GROUP BY did_number_normalized
        HAVING COUNT(*) > 1
    `);
    console.log(`Duplicate active DID collisions: ${collisions.rows.length}`);
    if (collisions.rows.length > 0) {
        console.log("Collisions found:", collisions.rows);
    }

    // Check American Amicable status
    const amicRes = await client.query(`
        SELECT id, carrier_name, did_number, is_active 
        FROM carrier_did_inventory 
        WHERE did_number_normalized = '8889847005'
    `);
    console.log("American Amicable rows matching DID 8889847005:");
    console.log(amicRes.rows);

  } catch (error) {
    if (client) await client.query('ROLLBACK');
    console.error("Cleanup failed:", error);
  } finally {
    client.release();
    await pool.end();
  }
}

run();
