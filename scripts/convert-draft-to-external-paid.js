#!/usr/bin/env node
/**
 * Convert First Live Payroll Draft → Historical External Paid
 * 
 * Business correction: XLS "paid" means agent was already paid from bank.
 * The 11-row DRAFT batch should not generate new bank payments — they're
 * already paid per XLS evidence.
 * 
 * Uses existing batch bf9d8afa and moves it through:
 *   DRAFT → APPROVED → PAID → CLOSED
 * with disbursements recorded as external/historical.
 */

const { Pool } = require('pg');
const crypto = require('crypto');


const DB_URL = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!DB_URL) { throw new Error('DATABASE_URL is required. Set DATABASE_URL_UNPOOLED or DATABASE_URL env var.'); }

const pool = new Pool({ connectionString: DB_URL });

const ORG_ID = '8346c555-91c2-44f9-b5af-806d84be990a';
const ALEX_SIEGEL_ID = 'e64ded28-5b58-47b2-b004-b98c0a8d8a9c';

const BATCH_ID = 'bf9d8afa-d3b8-4de5-834f-9a474d2d0f68';
const PAY_PERIOD_ID = '042a6f28-97a4-4fbf-a41e-2a2b923869df';

const REFERENCE = 'XLS_AGENT_PAID_2026_05_25_TO_2026_05_29';
const NOTES = 'Agent payment already completed externally per XLS paid status. Converted from draft batch to historical/external paid — no new bank payment sent.';
const PAID_AT = '2026-05-29T23:59:59Z'; // pay window close

async function getSnapshot(client) {
  const counts = {};
  for (const [label, q] of [
    ['payout_status_PAID', "SELECT COUNT(*) FROM policy_commissions WHERE payout_status = 'PAID'"],
    ['disbursements', 'SELECT COUNT(*) FROM disbursements'],
    ['disbursement_allocations', 'SELECT COUNT(*) FROM disbursement_allocations'],
  ]) {
    const { rows: [r] } = await client.query(q);
    counts[label] = parseInt(r.count);
  }
  const { rows: [el] } = await client.query(`
    SELECT COUNT(*) AS count, COALESCE(SUM(pc.agent_commission_amount),0) AS amount
    FROM policy_commissions pc JOIN users u ON pc.agent_id = u.id
    WHERE pc.comp_status = 'CALCULATED' AND pc.commission_status = 'PAID' AND pc.agent_commission_amount > 0
      AND pc.payout_status NOT IN ('PAID','REVERSED','HELD') AND pc.pay_period_id IS NULL
      AND NOT EXISTS (SELECT 1 FROM producer_statement_lines psl JOIN producer_statements ps ON psl.producer_statement_id = ps.id WHERE psl.policy_commission_id = pc.id AND ps.status NOT IN ('VOIDED'))
      AND (pc.is_test_data IS NULL OR pc.is_test_data = false) AND u.status = 'ACTIVE' AND u.is_active = true
  `);
  counts.eligible_count = parseInt(el.count);
  counts.eligible_amount = parseFloat(el.amount);
  return counts;
}

async function main() {
  const client = await pool.connect();

  try {
    console.log('╔══════════════════════════════════════════════════════════════════╗');
    console.log('║  CONVERT DRAFT BATCH → HISTORICAL EXTERNAL PAID                ║');
    console.log('║  XLS paid = agent already paid. No new bank payment.            ║');
    console.log('╚══════════════════════════════════════════════════════════════════╝');
    console.log();

    // ─── VERIFY STARTING STATE ───
    const { rows: [batch] } = await client.query(
      `SELECT status, title FROM payout_batches WHERE id = $1`, [BATCH_ID]
    );
    if (!batch) { console.log('❌ ABORT: Batch not found'); return; }
    if (batch.status !== 'DRAFT') {
      console.log(`❌ ABORT: Batch status is ${batch.status}, expected DRAFT`);
      return;
    }
    console.log(`Batch: ${batch.title}`);
    console.log(`Status: ${batch.status}`);

    // Get batch items (one per agent)
    const { rows: items } = await client.query(`
      SELECT pbi.id AS item_id, pbi.payee_user_id AS agent_id,
             pbi.approved_amount, pbi.producer_statement_id,
             u.first_name || ' ' || u.last_name AS agent_name
      FROM payout_batch_items pbi
      JOIN users u ON pbi.payee_user_id = u.id
      WHERE pbi.payout_batch_id = $1 AND pbi.status != 'CANCELLED'
      ORDER BY u.last_name
    `, [BATCH_ID]);

    console.log(`\nBatch items: ${items.length} (expected 4)`);
    if (items.length !== 4) { console.log('❌ ABORT: Expected 4 items'); return; }

    let batchTotal = 0;
    for (const item of items) {
      const amt = parseFloat(item.approved_amount);
      batchTotal += amt;
      console.log(`  ${item.agent_name.padEnd(20)} | $${amt.toFixed(2)}`);
    }
    console.log(`  TOTAL: $${batchTotal.toFixed(2)}`);
    if (Math.abs(batchTotal - 3012.22) > 0.50) {
      console.log('❌ ABORT: Total mismatch'); return;
    }

    // Verify the 11 commissions are NOT yet PAID
    const { rows: commissions } = await client.query(`
      SELECT pc.id AS pc_id, pc.payout_status
      FROM policy_commissions pc
      WHERE pc.pay_period_id = $1
    `, [PAY_PERIOD_ID]);
    console.log(`\nCommissions in pay period: ${commissions.length} (expected 11)`);
    if (commissions.length !== 11) { console.log('❌ ABORT: Expected 11'); return; }

    const alreadyPaid = commissions.filter(c => c.payout_status === 'PAID').length;
    if (alreadyPaid > 0) {
      console.log(`❌ ABORT: ${alreadyPaid} already PAID`); return;
    }

    const before = await getSnapshot(client);
    console.log('\n=== BEFORE SNAPSHOT ===');
    console.log(`  payout_status_PAID: ${before.payout_status_PAID} (expected 75)`);
    console.log(`  disbursements: ${before.disbursements}`);
    console.log(`  eligible: ${before.eligible_count} / $${before.eligible_amount.toFixed(2)}`);

    // ─── BEGIN TRANSACTION ───
    await client.query('BEGIN');
    console.log('\n=== CONVERSION STARTED (in transaction) ===');

    // ─── 1. CREATE DISBURSEMENTS (one per agent) ───
    const disbursementIds = {};
    for (const item of items) {
      const amt = parseFloat(item.approved_amount);
      const disbId = crypto.randomUUID();
      disbursementIds[item.agent_id] = disbId;

      await client.query(`
        INSERT INTO disbursements (id, organization_id, payout_batch_id, payment_method,
                                  reference_number, external_reference, paid_to_name,
                                  paid_to_user_id, gross_amount, paid_at, status, notes,
                                  recorded_by_user_id, created_at, updated_at)
        VALUES ($1, $2, $3, 'MANUAL', $4, $4, $5, $6, $7, $8, 'FULLY_ALLOCATED', $9, $10, NOW(), NOW())
      `, [
        disbId, ORG_ID, BATCH_ID, REFERENCE,
        item.agent_name, item.agent_id, amt, PAID_AT, NOTES, ALEX_SIEGEL_ID
      ]);
      console.log(`  ✅ Disbursement: ${item.agent_name} $${amt.toFixed(2)} → ${disbId}`);
    }

    // ─── 2. CREATE DISBURSEMENT ALLOCATIONS ───
    for (const item of items) {
      const amt = parseFloat(item.approved_amount);
      const allocId = crypto.randomUUID();
      await client.query(`
        INSERT INTO disbursement_allocations (id, disbursement_id, payout_batch_item_id,
                                             allocated_amount, created_by_user_id, created_at)
        VALUES ($1, $2, $3, $4, $5, NOW())
      `, [allocId, disbursementIds[item.agent_id], item.item_id, amt, ALEX_SIEGEL_ID]);
      console.log(`  ✅ Allocation: ${item.agent_name} $${amt.toFixed(2)}`);
    }

    // ─── 3. UPDATE PRODUCER STATEMENTS → PAID ───
    for (const item of items) {
      await client.query(`
        UPDATE producer_statements SET status = 'PAID', paid_at = $1
        WHERE id = $2
      `, [PAID_AT, item.producer_statement_id]);
    }
    console.log(`  ✅ ${items.length} producer statements → PAID`);

    // ─── 4. UPDATE BATCH ITEMS → PAID ───
    await client.query(`
      UPDATE payout_batch_items
      SET status = 'PAID', paid_amount = approved_amount, updated_at = NOW()
      WHERE payout_batch_id = $1 AND status != 'CANCELLED'
    `, [BATCH_ID]);
    console.log(`  ✅ Batch items → PAID`);

    // ─── 5. UPDATE BATCH → CLOSED with conversion notes ───
    await client.query(`
      UPDATE payout_batches
      SET status = 'CLOSED',
          description = $1,
          approved_by_user_id = $2, approved_at = NOW(),
          closed_by_user_id = $2, closed_at = NOW(),
          updated_at = NOW()
      WHERE id = $3
    `, [
      'Converted to historical/external paid batch based on XLS confirmation. No new bank payment sent. ' + NOTES,
      ALEX_SIEGEL_ID, BATCH_ID
    ]);
    console.log(`  ✅ Batch → CLOSED (with conversion notes)`);

    // ─── 6. UPDATE PAY PERIOD → CLOSED ───
    await client.query(`
      UPDATE pay_periods
      SET status = 'CLOSED',
          locked_by = $1, locked_at = NOW(),
          closed_by = $1, closed_at = NOW(),
          updated_at = NOW()
      WHERE id = $2
    `, [ALEX_SIEGEL_ID, PAY_PERIOD_ID]);
    console.log(`  ✅ Pay period → CLOSED`);

    // ─── 7. UPDATE 11 COMMISSIONS → payout_status = PAID ───
    const { rowCount } = await client.query(`
      UPDATE policy_commissions
      SET payout_status = 'PAID', updated_at = NOW()
      WHERE pay_period_id = $1 AND payout_status != 'PAID'
    `, [PAY_PERIOD_ID]);
    console.log(`  ✅ ${rowCount} commissions → payout_status = PAID`);

    // ─── AFTER SNAPSHOT ───
    const after = await getSnapshot(client);
    console.log('\n=== AFTER SNAPSHOT ===');
    console.log(`  payout_status_PAID: ${after.payout_status_PAID} (expected 86)`);
    console.log(`  disbursements: ${after.disbursements}`);
    console.log(`  eligible: ${after.eligible_count} / $${after.eligible_amount.toFixed(2)}`);

    // ─── VERIFICATION ───
    console.log('\n=== VERIFICATION ===');
    let allPass = true;

    const checks = [
      { name: 'payout_status_PAID total', expected: 86, actual: after.payout_status_PAID },
      { name: 'eligible_count', expected: 0, actual: after.eligible_count },
      { name: 'new disbursements', expected: 4, actual: after.disbursements - before.disbursements },
    ];
    for (const c of checks) {
      const pass = c.actual === c.expected;
      console.log(`  ${pass ? '✅' : '❌'} ${c.name}: ${c.actual} (expected ${c.expected})`);
      if (!pass) allPass = false;
    }

    const eligAmtPass = after.eligible_amount === 0;
    console.log(`  ${eligAmtPass ? '✅' : '❌'} eligible_amount: $${after.eligible_amount.toFixed(2)} (expected $0.00)`);
    if (!eligAmtPass) allPass = false;

    // Batch status
    const { rows: [batchAfter] } = await client.query('SELECT status FROM payout_batches WHERE id = $1', [BATCH_ID]);
    console.log(`  ${batchAfter.status === 'CLOSED' ? '✅' : '❌'} batch status: ${batchAfter.status}`);
    if (batchAfter.status !== 'CLOSED') allPass = false;

    // No post-dated/pending/chargeback paid
    for (const [label, status] of [['POST_DATED','POST_DATED'],['PENDING','PENDING'],['CHARGEBACK','CHARGEBACK']]) {
      const { rows: [r] } = await client.query(
        `SELECT COUNT(*) FROM policy_commissions WHERE commission_status = $1 AND payout_status = 'PAID'`, [status]
      );
      const pass = parseInt(r.count) === 0;
      console.log(`  ${pass ? '✅' : '❌'} ${label} with PAID: ${r.count}`);
      if (!pass) allPass = false;
    }

    // No live (non-historical) draft batches remain
    const { rows: [draftCheck] } = await client.query("SELECT COUNT(*) FROM payout_batches WHERE status = 'DRAFT'");
    console.log(`  ${parseInt(draftCheck.count) === 0 ? '✅' : '❌'} remaining DRAFT batches: ${draftCheck.count}`);
    if (parseInt(draftCheck.count) !== 0) allPass = false;

    // Total paid amount
    const { rows: [totalPaid] } = await client.query(`
      SELECT COALESCE(SUM(da.allocated_amount), 0) AS total
      FROM disbursement_allocations da
      JOIN disbursements d ON da.disbursement_id = d.id
      WHERE d.status NOT IN ('VOIDED')
    `);
    const paidTotal = parseFloat(totalPaid.total);
    const expectedPaidTotal = 20357.21 + 3012.22;
    const paidPass = Math.abs(paidTotal - expectedPaidTotal) < 1.0;
    console.log(`  ${paidPass ? '✅' : '❌'} total paid through disbursements: $${paidTotal.toFixed(2)} (expected ~$${expectedPaidTotal.toFixed(2)})`);
    if (!paidPass) allPass = false;

    // ─── COMMIT OR ROLLBACK ───
    if (allPass) {
      await client.query('COMMIT');
      console.log('\n✅ TRANSACTION COMMITTED — Batch converted to external paid');
    } else {
      await client.query('ROLLBACK');
      console.log('\n❌ TRANSACTION ROLLED BACK — verification failed');
    }

    console.log('\n=== CREATED IDs ===');
    console.log('Disbursements:');
    for (const item of items) {
      console.log(`  ${item.agent_name}: ${disbursementIds[item.agent_id]}`);
    }

  } catch (err) {
    await client.query('ROLLBACK');
    console.error('\n❌ ERROR — TRANSACTION ROLLED BACK');
    console.error(err.message);
    console.error(err.stack);
  } finally {
    client.release();
    await pool.end();
  }
}

main();
