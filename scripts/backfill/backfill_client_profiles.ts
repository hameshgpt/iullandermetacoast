/**
 * backfill_client_profiles.ts
 *
 * Two-part backfill:
 *   1. PHONE BACKFILL  – derive `phone` from `phone_normalized` (strip +1 prefix)
 *   2. AGENT LINK       – derive `assigned_agent_id` via the sold_import_rows chain
 *
 * Safety guarantees:
 *   - Never creates new clients / applications / policies
 *   - Never modifies policy_commissions
 *   - Never overwrites existing non-null values
 *   - Idempotent: second run produces 0 changes
 *
 * Usage:  npx tsx scripts/backfill/backfill_client_profiles.ts
 */

import pg from 'pg';
import { config } from 'dotenv';
import { resolve, dirname } from 'path';
import { writeFileSync, mkdirSync } from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load .env.local from project root
config({ path: resolve(process.cwd(), '.env.local') });

const { Client } = pg;

interface ProofRecord {
  timestamp: string;
  phone_backfill: {
    total_audited: number;
    backfilled: number;
    skipped_already_set: number;
    invalid_flagged: number;
    details: Array<{ client_id: string; phone_normalized: string; derived_phone: string | null; action: string }>;
  };
  agent_link_backfill: {
    total_audited: number;
    linked: number;
    ambiguous_skipped: number;
    no_agent_found: number;
    skipped_already_set: number;
    details: Array<{ client_id: string; action: string; agent_id?: string; agent_count?: number }>;
  };
}

async function run(): Promise<void> {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  console.log('✅ Connected to database');

  // Counters
  let phoneAudited = 0;
  let phoneBackfilled = 0;
  let phoneSkippedAlreadySet = 0;
  let phoneInvalid = 0;
  const phoneDetails: ProofRecord['phone_backfill']['details'] = [];

  let agentAudited = 0;
  let agentLinked = 0;
  let agentAmbiguous = 0;
  let agentNotFound = 0;
  let agentSkippedAlreadySet = 0;
  const agentDetails: ProofRecord['agent_link_backfill']['details'] = [];

  try {
    // ════════════════════════════════════════════════
    // PART 1: PHONE BACKFILL
    // ════════════════════════════════════════════════
    console.log('\n══════════════════════════════════════');
    console.log('PART 1: PHONE BACKFILL');
    console.log('══════════════════════════════════════');

    // Get all clients that have phone_normalized but might need phone backfill
    const phoneRows = await client.query(`
      SELECT id, phone, phone_normalized
      FROM clients
      WHERE phone_normalized IS NOT NULL
      ORDER BY created_at
    `);

    phoneAudited = phoneRows.rows.length;

    for (const row of phoneRows.rows) {
      // Skip if phone is already set (never overwrite)
      if (row.phone !== null && row.phone !== '') {
        phoneSkippedAlreadySet++;
        phoneDetails.push({
          client_id: row.id,
          phone_normalized: row.phone_normalized,
          derived_phone: null,
          action: 'SKIPPED_ALREADY_SET',
        });
        continue;
      }

      // Strip +1 prefix from phone_normalized to get 10-digit phone
      const normalized: string = row.phone_normalized;
      let digits = normalized.replace(/\D/g, '');

      // If starts with '1' and is 11 digits, strip the leading '1'
      if (digits.length === 11 && digits.startsWith('1')) {
        digits = digits.substring(1);
      }

      // Validate: must be exactly 10 digits
      if (digits.length !== 10 || !/^\d{10}$/.test(digits)) {
        phoneInvalid++;
        phoneDetails.push({
          client_id: row.id,
          phone_normalized: normalized,
          derived_phone: digits,
          action: `INVALID_PHONE (${digits.length} digits)`,
        });
        continue;
      }

      // Set phone = 10-digit value
      await client.query(
        `UPDATE clients SET phone = $1 WHERE id = $2 AND phone IS NULL`,
        [digits, row.id]
      );
      phoneBackfilled++;
      phoneDetails.push({
        client_id: row.id,
        phone_normalized: normalized,
        derived_phone: digits,
        action: 'BACKFILLED',
      });
    }

    console.log(`  Total audited:        ${phoneAudited}`);
    console.log(`  Phone backfilled:     ${phoneBackfilled}`);
    console.log(`  Skipped (already set):${phoneSkippedAlreadySet}`);
    console.log(`  Invalid (flagged):    ${phoneInvalid}`);

    // ════════════════════════════════════════════════
    // PART 2: AGENT LINK BACKFILL
    // ════════════════════════════════════════════════
    console.log('\n══════════════════════════════════════');
    console.log('PART 2: AGENT LINK BACKFILL');
    console.log('══════════════════════════════════════');

    // Get clients created from imports (have import_batch_id) that may need agent linking
    const agentRows = await client.query(`
      SELECT id, assigned_agent_id, import_batch_id
      FROM clients
      WHERE import_batch_id IS NOT NULL
      ORDER BY created_at
    `);

    agentAudited = agentRows.rows.length;

    for (const row of agentRows.rows) {
      // Skip if assigned_agent_id already set (never overwrite)
      if (row.assigned_agent_id !== null) {
        agentSkippedAlreadySet++;
        agentDetails.push({
          client_id: row.id,
          action: 'SKIPPED_ALREADY_SET',
          agent_id: row.assigned_agent_id,
        });
        continue;
      }

      // Follow the chain:
      //   client → applications.client_id → policies.application_id → sold_import_rows.target_policy_id
      //   → sold_import_rows.matched_agent_id
      const agentResult = await client.query(`
        SELECT DISTINCT sir.matched_agent_id
        FROM applications a
        JOIN policies p ON p.application_id = a.id
        JOIN sold_import_rows sir ON sir.target_policy_id = p.id
        WHERE a.client_id = $1
          AND sir.matched_agent_id IS NOT NULL
      `, [row.id]);

      const distinctAgents = agentResult.rows.filter(r => r.matched_agent_id !== null);

      if (distinctAgents.length === 0) {
        agentNotFound++;
        agentDetails.push({
          client_id: row.id,
          action: 'NO_AGENT_FOUND',
          agent_count: 0,
        });
      } else if (distinctAgents.length === 1) {
        const agentId = distinctAgents[0].matched_agent_id;
        await client.query(
          `UPDATE clients SET assigned_agent_id = $1 WHERE id = $2 AND assigned_agent_id IS NULL`,
          [agentId, row.id]
        );
        agentLinked++;
        agentDetails.push({
          client_id: row.id,
          action: 'LINKED',
          agent_id: agentId,
          agent_count: 1,
        });
      } else {
        agentAmbiguous++;
        agentDetails.push({
          client_id: row.id,
          action: 'AMBIGUOUS_MULTIPLE_AGENTS',
          agent_count: distinctAgents.length,
        });
      }
    }

    console.log(`  Total audited:        ${agentAudited}`);
    console.log(`  Agent linked:         ${agentLinked}`);
    console.log(`  Ambiguous (skipped):  ${agentAmbiguous}`);
    console.log(`  No agent found:       ${agentNotFound}`);
    console.log(`  Skipped (already set):${agentSkippedAlreadySet}`);

    // ════════════════════════════════════════════════
    // OUTPUT SUMMARY
    // ════════════════════════════════════════════════
    console.log('\n══════════════════════════════════════');
    console.log('SUMMARY');
    console.log('══════════════════════════════════════');
    console.log(`  Phone: ${phoneBackfilled} backfilled, ${phoneSkippedAlreadySet} skipped, ${phoneInvalid} invalid`);
    console.log(`  Agent: ${agentLinked} linked, ${agentAmbiguous} ambiguous, ${agentNotFound} not found, ${agentSkippedAlreadySet} skipped`);

    // ════════════════════════════════════════════════
    // PROOF JSON
    // ════════════════════════════════════════════════
    const proof: ProofRecord = {
      timestamp: new Date().toISOString(),
      phone_backfill: {
        total_audited: phoneAudited,
        backfilled: phoneBackfilled,
        skipped_already_set: phoneSkippedAlreadySet,
        invalid_flagged: phoneInvalid,
        details: phoneDetails,
      },
      agent_link_backfill: {
        total_audited: agentAudited,
        linked: agentLinked,
        ambiguous_skipped: agentAmbiguous,
        no_agent_found: agentNotFound,
        skipped_already_set: agentSkippedAlreadySet,
        details: agentDetails,
      },
    };

    const proofPath = resolve(__dirname, 'backfill_client_profiles_proof.json');
    mkdirSync(dirname(proofPath), { recursive: true });
    writeFileSync(proofPath, JSON.stringify(proof, null, 2));
    console.log(`\n✅ Proof saved to ${proofPath}`);

  } catch (err) {
    console.error('❌ Error during backfill:', err);
    throw err;
  } finally {
    await client.end();
    console.log('🔌 Database connection closed');
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
