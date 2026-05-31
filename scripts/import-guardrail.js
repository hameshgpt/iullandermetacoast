#!/usr/bin/env node
/**
 * Import Safety Guardrail
 * 
 * Require this module at the top of any import script.
 * It verifies the target database, displays environment info,
 * and requires explicit confirmation before proceeding.
 * 
 * Usage:
 *   const { confirmImport } = require('./import-guardrail');
 *   await confirmImport({
 *     mode: 'DRY_RUN_ONLY' | 'CONTROLLED_PRODUCTION_IMPORT',
 *     expectedRows: 31,
 *     description: 'XLS sold sheet import — 31 approved rows',
 *     batchId: 'uuid-here',
 *   });
 */

const readline = require('readline');

/**
 * @param {import('pg').Client} dbClient - Connected pg client
 * @param {Object} opts
 * @param {'DRY_RUN_ONLY'|'CONTROLLED_PRODUCTION_IMPORT'} opts.mode
 * @param {number} opts.expectedRows
 * @param {string} opts.description
 * @param {string} opts.batchId
 * @returns {Promise<boolean>} - true if confirmed, false if aborted
 */
async function confirmImport(dbClient, opts) {
  const { mode, expectedRows, description, batchId } = opts;

  // Query database identity
  const { rows: [dbInfo] } = await dbClient.query(
    'SELECT current_database() AS db, current_user AS usr'
  );

  // Extract host from connection string
  const connStr = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || '';
  const hostMatch = connStr.match(/@([^/]+)\//);
  const host = hostMatch ? hostMatch[1] : 'UNKNOWN';

  // Detect environment
  let environment = 'UNKNOWN';
  if (host.includes('neon.tech')) {
    // Check for branch indicator in Neon host
    if (host.includes('-staging') || host.includes('-dev') || host.includes('-branch')) {
      environment = 'STAGING (Neon branch)';
    } else {
      environment = 'PRODUCTION';
    }
  } else if (host.includes('localhost') || host.includes('127.0.0.1')) {
    environment = 'LOCAL';
  }

  // Display confirmation banner
  const isProduction = environment === 'PRODUCTION';
  const isDryRun = mode === 'DRY_RUN_ONLY';

  console.log();
  console.log('╔══════════════════════════════════════════════════════════════════╗');
  console.log('║                    IMPORT SAFETY GUARDRAIL                      ║');
  console.log('╠══════════════════════════════════════════════════════════════════╣');
  console.log(`║  Database host:  ${host.substring(0, 47).padEnd(47)} ║`);
  console.log(`║  Database name:  ${dbInfo.db.padEnd(47)} ║`);
  console.log(`║  Database user:  ${dbInfo.usr.padEnd(47)} ║`);
  console.log(`║  Environment:    ${environment.padEnd(47)} ║`);
  console.log(`║  Import mode:    ${mode.padEnd(47)} ║`);
  console.log(`║  Expected rows:  ${String(expectedRows).padEnd(47)} ║`);
  console.log(`║  Batch ID:       ${batchId.substring(0, 47).padEnd(47)} ║`);
  console.log('╠══════════════════════════════════════════════════════════════════╣');
  console.log(`║  Description:    ${description.substring(0, 47).padEnd(47)} ║`);
  console.log('╚══════════════════════════════════════════════════════════════════╝');
  console.log();

  if (isProduction && !isDryRun) {
    console.log('⚠️  WARNING: This is a PRODUCTION database.');
    console.log('⚠️  Mode is CONTROLLED_PRODUCTION_IMPORT — changes WILL be committed.');
    console.log();
  }

  if (isDryRun) {
    console.log('ℹ️  DRY RUN mode — transaction will be ROLLED BACK after verification.');
    console.log();
  }

  // Non-interactive mode (CI/scripts): check for IMPORT_CONFIRMED env var
  if (process.env.IMPORT_CONFIRMED === 'true') {
    console.log('✅ Auto-confirmed via IMPORT_CONFIRMED=true environment variable.');
    return true;
  }

  // Interactive confirmation
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  const confirmText = isProduction && !isDryRun
    ? `Type "PRODUCTION IMPORT ${expectedRows} ROWS" to confirm: `
    : `Type "yes" to confirm: `;

  const expectedAnswer = isProduction && !isDryRun
    ? `PRODUCTION IMPORT ${expectedRows} ROWS`
    : 'yes';

  return new Promise((resolve) => {
    rl.question(confirmText, (answer) => {
      rl.close();
      if (answer.trim() === expectedAnswer) {
        console.log('✅ Confirmed. Proceeding...\n');
        resolve(true);
      } else {
        console.log('❌ Aborted. No changes made.\n');
        resolve(false);
      }
    });
  });
}

/**
 * After import completes, print rollback instructions.
 */
function printRollbackInstructions(batchId) {
  console.log();
  console.log('═══════════════════════════════════════════════════════════════════');
  console.log('  ROLLBACK INSTRUCTIONS (if needed)');
  console.log('═══════════════════════════════════════════════════════════════════');
  console.log(`  Batch ID: ${batchId}`);
  console.log();
  console.log('  -- Step 1: Find all policy IDs in this batch');
  console.log(`  SELECT target_policy_id FROM sold_import_rows WHERE batch_id = '${batchId}';`);
  console.log();
  console.log('  -- Step 2: Delete in dependency order');
  console.log(`  DELETE FROM policy_commissions WHERE policy_id IN (SELECT target_policy_id FROM sold_import_rows WHERE batch_id = '${batchId}');`);
  console.log(`  DELETE FROM policies WHERE import_batch_id = '${batchId}';`);
  console.log(`  DELETE FROM applications WHERE import_batch_id = '${batchId}';`);
  console.log(`  DELETE FROM clients WHERE import_batch_id = '${batchId}';`);
  console.log(`  DELETE FROM sold_import_rows WHERE batch_id = '${batchId}';`);
  console.log(`  DELETE FROM sold_import_batches WHERE id = '${batchId}';`);
  console.log('═══════════════════════════════════════════════════════════════════');
}

module.exports = { confirmImport, printRollbackInstructions };
