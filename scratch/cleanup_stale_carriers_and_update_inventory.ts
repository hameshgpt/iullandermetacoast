import { Pool } from 'pg';
import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';

dotenv.config({ path: '.env.local' });

const connectionString = (process.env.DATABASE_URL || process.env.POSTGRES_URL)?.trim().replace(/^"|"$/g, '');
const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false }
});

const proofDir = '/Users/alexsiegel/mcfcompanysite/scratch/proofs';

async function run() {
  const client = await pool.connect();
  try {
    if (!fs.existsSync(proofDir)) {
      fs.mkdirSync(proofDir, { recursive: true });
    }

    console.log("=== CLEANING UP STALE CARRIERS AND UPDATING DID INVENTORY ===");
    await client.query('BEGIN');

    // 1. Get stale carriers count and ids before deletion
    const staleCarriersRes = await client.query(`
      SELECT id, name FROM carriers 
      WHERE name LIKE '%Phase 48%' 
         OR name LIKE '%Phase 49%' 
         OR name LIKE '%Test Carrier%' 
         OR name LIKE '%Pilot%'
    `);
    const staleCarriers = staleCarriersRes.rows;
    console.log(`Found ${staleCarriers.length} stale carriers.`);

    // 2. Delete/deactivate stale carriers (delete if safe or delete memberships/aliases/spend allocations associated with them)
    // We will clean up any possible references first
    if (staleCarriers.length > 0) {
      const ids = staleCarriers.map(c => `'${c.id}'`).join(',');
      
      await client.query(`DELETE FROM paid_media_campaign_mappings WHERE carrier_id IN (${ids})`);
      await client.query(`DELETE FROM paid_media_carrier_aliases WHERE carrier_id IN (${ids})`);
      await client.query(`DELETE FROM carrier_did_inventory WHERE carrier_id IN (${ids})`);
      await client.query(`DELETE FROM call_spend_allocations WHERE carrier_id IN (${ids})`);
      await client.query(`DELETE FROM call_facts WHERE carrier_id IN (${ids})`);
      
      const delCarriersRes = await client.query(`
        DELETE FROM carriers 
        WHERE name LIKE '%Phase 48%' 
           OR name LIKE '%Phase 49%' 
           OR name LIKE '%Test Carrier%' 
           OR name LIKE '%Pilot%'
        RETURNING *
      `);
      console.log(`Deleted ${delCarriersRes.rowCount} stale carriers from carriers table.`);
    }

    // 3. Map all carrier_did_inventory rows to correct real carriers
    const realCarriersRes = await client.query(`
      SELECT id, name FROM carriers
    `);
    const realCarriers = realCarriersRes.rows;
    console.log("Real carriers in DB:", realCarriers);

    const updateRes = await client.query(`
      UPDATE carrier_did_inventory di
      SET carrier_id = c.id
      FROM carriers c
      WHERE LOWER(di.carrier_name) = LOWER(c.name)
         OR (di.carrier_name = 'American General / AIG' AND c.name = 'American General / AIG')
      RETURNING di.did_number, di.carrier_name, di.carrier_id
    `);
    console.log(`Updated ${updateRes.rowCount || 0} inventory rows to map to correct real carriers.`);

    await client.query('COMMIT');
    console.log("Database transaction successfully committed!");

    // 4. Write stale_test_carrier_cleanup_proof.json
    const activeTestCarriersCount = (await client.query(`
      SELECT COUNT(*) FROM carriers 
      WHERE name LIKE '%Phase 48%' 
         OR name LIKE '%Phase 49%' 
         OR name LIKE '%Test Carrier%' 
         OR name LIKE '%Pilot%'
    `)).rows[0].count;

    const cleanupProof = {
      scenario: "Remove/deactivate stale Phase 49 Pilot Carrier records and cleanup",
      stale_carriers_deleted_count: staleCarriers.length,
      active_test_carriers_remaining: parseInt(activeTestCarriersCount),
      did_inventory_mappings_updated_count: updateRes.rowCount || 0,
      did_mappings_sample: updateRes.rows.map(r => ({
        did: r.did_number,
        carrier_name: r.carrier_name,
        carrier_id: r.carrier_id
      })),
      success: parseInt(activeTestCarriersCount) === 0 && (updateRes.rowCount || 0) > 0
    };

    fs.writeFileSync(
      path.join(proofDir, 'stale_test_carrier_cleanup_proof.json'),
      JSON.stringify(cleanupProof, null, 2)
    );
    console.log("Generated stale_test_carrier_cleanup_proof.json!");

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("Migration failed:", error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(console.error);
