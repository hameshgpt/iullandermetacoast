#!/usr/bin/env node
/**
 * First Live Payroll Batch — DRAFT ONLY
 * 
 * Generates the first live payroll batch for the 5/25-5/29 pay window.
 * Creates pay period, producer statements, lines, and batch items in DRAFT.
 * 
 * Does NOT:
 * - Record disbursements
 * - Allocate disbursements
 * - Set payout_status = PAID
 * - Mark any commission as paid to agents
 */

const { Pool } = require('pg');
const crypto = require('crypto');


const DB_URL = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!DB_URL) { throw new Error('DATABASE_URL is required. Set DATABASE_URL_UNPOOLED or DATABASE_URL env var.'); }

const pool = new Pool({ connectionString: DB_URL });

const ORG_ID = '8346c555-91c2-44f9-b5af-806d84be990a';
const ALEX_SIEGEL_ID = 'e64ded28-5b58-47b2-b004-b98c0a8d8a9c';

// Expected values for verification
const EXPECTED_ROWS = 11;
const EXPECTED_AGENTS = 4;
const EXPECTED_TOTAL = 3012.22;
const EXPECTED_BY_AGENT = {
  'Danny Belly': { count: 4, amount: 1074.15 },
  'Kaleb Ferguson': { count: 4, amount: 943.83 },
  'Alex Montague': { count: 2, amount: 518.24 },
  'James Plake': { count: 1, amount: 476.00 },
};

async function getSnapshot(client) {
  const counts = {};
  for (const [label, q] of [
    ['payout_batches', 'SELECT COUNT(*) FROM payout_batches'],
    ['payout_batch_items', 'SELECT COUNT(*) FROM payout_batch_items'],
    ['disbursements', 'SELECT COUNT(*) FROM disbursements'],
    ['disbursement_allocations', 'SELECT COUNT(*) FROM disbursement_allocations'],
    ['producer_statements', 'SELECT COUNT(*) FROM producer_statements'],
    ['producer_statement_lines', 'SELECT COUNT(*) FROM producer_statement_lines'],
    ['pay_periods', 'SELECT COUNT(*) FROM pay_periods'],
    ['payout_status_PAID', "SELECT COUNT(*) FROM policy_commissions WHERE payout_status = 'PAID'"],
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
    console.log('║  FIRST LIVE PAYROLL BATCH — DRAFT ONLY                         ║');
    console.log('║  Pay window: 2026-05-25 through 2026-05-29                     ║');
    console.log('║  NO disbursements • NO payout_status changes • REVIEW ONLY     ║');
    console.log('╚══════════════════════════════════════════════════════════════════╝');
    console.log();

    // ─── BEFORE SNAPSHOT ───
    console.log('=== BEFORE SNAPSHOT ===');
    const before = await getSnapshot(client);
    for (const [k, v] of Object.entries(before)) {
      console.log(`  ${k}: ${k.includes('amount') ? '$' + v.toFixed(2) : v}`);
    }

    // Verify starting conditions
    if (before.eligible_count !== EXPECTED_ROWS) {
      console.log(`\n❌ ABORT: Expected ${EXPECTED_ROWS} eligible rows, found ${before.eligible_count}`);
      client.release(); await pool.end(); return;
    }
    if (Math.abs(before.eligible_amount - EXPECTED_TOTAL) > 0.50) {
      console.log(`\n❌ ABORT: Expected ~$${EXPECTED_TOTAL}, found $${before.eligible_amount.toFixed(2)}`);
      client.release(); await pool.end(); return;
    }
    console.log('\n  ✅ Pre-conditions match: 11 rows / $3,012.22');

    // ─── FETCH ELIGIBLE ROWS ───
    const { rows: eligible } = await client.query(`
      SELECT pc.id AS pc_id, pc.agent_id, pc.policy_id, pc.agent_commission_amount,
             pc.estimated_annual_premium, pc.commission_status, pc.comp_status,
             pc.payout_status,
             p.policy_number, p.application_id,
             a.carrier_id,
             u.first_name || ' ' || u.last_name AS agent_name,
             cl.first_name || ' ' || cl.last_name AS client_name,
             cr.name AS carrier_name,
             sir.raw_row_json
      FROM policy_commissions pc
      JOIN users u ON pc.agent_id = u.id
      LEFT JOIN policies p ON pc.policy_id = p.id
      LEFT JOIN clients cl ON p.client_id = cl.id
      LEFT JOIN applications a ON p.application_id = a.id
      LEFT JOIN carriers cr ON a.carrier_id = cr.id
      LEFT JOIN sold_import_rows sir ON sir.target_policy_id = p.id
      WHERE pc.comp_status = 'CALCULATED' AND pc.commission_status = 'PAID' AND pc.agent_commission_amount > 0
        AND pc.payout_status NOT IN ('PAID','REVERSED','HELD') AND pc.pay_period_id IS NULL
        AND NOT EXISTS (SELECT 1 FROM producer_statement_lines psl JOIN producer_statements ps ON psl.producer_statement_id = ps.id WHERE psl.policy_commission_id = pc.id AND ps.status NOT IN ('VOIDED'))
        AND (pc.is_test_data IS NULL OR pc.is_test_data = false)
        AND u.status = 'ACTIVE' AND u.is_active = true
      ORDER BY u.last_name, cl.last_name
    `);

    if (eligible.length !== EXPECTED_ROWS) {
      console.log(`\n❌ ABORT: Query returned ${eligible.length} rows, expected ${EXPECTED_ROWS}`);
      client.release(); await pool.end(); return;
    }

    // Group by agent
    const byAgent = {};
    for (const row of eligible) {
      if (!byAgent[row.agent_id]) byAgent[row.agent_id] = { name: row.agent_name, rows: [], total: 0 };
      byAgent[row.agent_id].rows.push(row);
      byAgent[row.agent_id].total += parseFloat(row.agent_commission_amount);
    }

    console.log('\n=== ELIGIBLE BY AGENT ===');
    for (const [, data] of Object.entries(byAgent)) {
      const exp = EXPECTED_BY_AGENT[data.name];
      const match = exp && exp.count === data.rows.length && Math.abs(exp.amount - data.total) < 0.01;
      console.log(`  ${match ? '✅' : '❌'} ${data.name}: ${data.rows.length} rows, $${data.total.toFixed(2)}`);
      for (const row of data.rows) {
        console.log(`      ${row.client_name?.trim().padEnd(25)} | ${(row.carrier_name || '').padEnd(18)} | ${row.policy_number} | $${parseFloat(row.agent_commission_amount).toFixed(2)}`);
      }
    }

    if (Object.keys(byAgent).length !== EXPECTED_AGENTS) {
      console.log(`\n❌ ABORT: Expected ${EXPECTED_AGENTS} agents, found ${Object.keys(byAgent).length}`);
      client.release(); await pool.end(); return;
    }

    // ─── BEGIN TRANSACTION ───
    await client.query('BEGIN');
    console.log('\n=== DRAFT BATCH GENERATION (in transaction) ===');

    // ─── 1. CREATE PAY PERIOD ───
    const payPeriodId = crypto.randomUUID();
    await client.query(`
      INSERT INTO pay_periods (id, organization_id, period_type, period_start_date, period_end_date,
                              payout_date, status, created_at, updated_at)
      VALUES ($1, $2, 'WEEKLY', '2026-05-25', '2026-05-29', '2026-05-30', 'OPEN', NOW(), NOW())
    `, [payPeriodId, ORG_ID]);
    console.log('  ✅ Pay period created (OPEN): ' + payPeriodId);

    // ─── 2. CREATE PAYOUT BATCH ───
    const payoutBatchId = crypto.randomUUID();
    await client.query(`
      INSERT INTO payout_batches (id, organization_id, pay_period_id, batch_type, status,
                                 title, description, created_by_user_id, created_at, updated_at)
      VALUES ($1, $2, $3, 'PRODUCER', 'DRAFT',
              'First Live Agent Payroll 2026-05-25 to 2026-05-29',
              'First live payroll batch. 11 carrier-paid commissions from 5/25-5/29 pay window. Agents: Danny Belly, Kaleb Ferguson, Alex Montague, James Plake. Total: $3,012.22.',
              $4, NOW(), NOW())
    `, [payoutBatchId, ORG_ID, payPeriodId, ALEX_SIEGEL_ID]);
    console.log('  ✅ Payout batch created (DRAFT): ' + payoutBatchId);

    // ─── 3-5. PER AGENT: producer_statement → lines → batch_item ───
    const wireExport = [];

    for (const [agentId, data] of Object.entries(byAgent)) {
      const agentTotal = +data.total.toFixed(2);

      // 3. Producer statement (DRAFT)
      const psId = crypto.randomUUID();
      await client.query(`
        INSERT INTO producer_statements (id, pay_period_id, organization_id, user_id,
                                        gross_confirmed_commission, adjustments_total, chargebacks_total,
                                        net_payable, status, generated_at, generated_by)
        VALUES ($1, $2, $3, $4, $5, 0, 0, $5, 'DRAFT', NOW(), $6)
      `, [psId, payPeriodId, ORG_ID, agentId, agentTotal, ALEX_SIEGEL_ID]);
      console.log(`  ✅ Producer statement (DRAFT) for ${data.name}: $${agentTotal}`);

      // 4. Producer statement lines
      for (const row of data.rows) {
        const amt = parseFloat(row.agent_commission_amount);
        await client.query(`
          INSERT INTO producer_statement_lines (id, producer_statement_id, policy_commission_id,
                                               line_type, application_id, policy_id, carrier_id,
                                               description, expected_commission_amount,
                                               confirmed_commission_amount, payable_amount,
                                               calc_snapshot, created_at)
          VALUES ($1, $2, $3, 'COMMISSION', $4, $5, $6,
                  $7, $8, $8, $8, '{}', NOW())
        `, [
          crypto.randomUUID(), psId, row.pc_id,
          row.application_id, row.policy_id, row.carrier_id,
          `${row.client_name?.trim()} - ${row.carrier_name} - ${row.policy_number}`,
          amt
        ]);
      }
      console.log(`    ${data.rows.length} producer_statement_lines created`);

      // 5. Payout batch item (DRAFT)
      const batchItemId = crypto.randomUUID();
      await client.query(`
        INSERT INTO payout_batch_items (id, payout_batch_id, organization_id, statement_type,
                                       producer_statement_id, payee_user_id,
                                       expected_amount, approved_amount, paid_amount,
                                       variance_amount, status, calc_snapshot, created_at, updated_at)
        VALUES ($1, $2, $3, 'PRODUCER', $4, $5, $6, $6, 0, 0, 'DRAFT', '{}', NOW(), NOW())
      `, [batchItemId, payoutBatchId, ORG_ID, psId, agentId, agentTotal]);
      console.log(`    Payout batch item created (DRAFT): $${agentTotal}`);

      // Build wire export entry
      const agentWire = {
        agent: data.name,
        agent_id: agentId,
        total: agentTotal,
        lines: data.rows.map(r => ({
          client: r.client_name?.trim(),
          carrier: r.carrier_name,
          policy: r.policy_number,
          premium: parseFloat(r.estimated_annual_premium),
          commission: parseFloat(r.agent_commission_amount),
        })),
      };
      wireExport.push(agentWire);
    }

    // ─── 6. SET pay_period_id ON COMMISSIONS (removes from eligibility) ───
    console.log('\n  Setting pay_period_id on 11 commissions...');
    let updated = 0;
    for (const row of eligible) {
      await client.query(`
        UPDATE policy_commissions SET pay_period_id = $1, updated_at = NOW() WHERE id = $2
      `, [payPeriodId, row.pc_id]);
      updated++;
    }
    console.log(`  ✅ ${updated} commissions assigned to pay period (payout_status UNCHANGED)`);

    // ─── AFTER SNAPSHOT ───
    console.log('\n=== AFTER SNAPSHOT (inside transaction) ===');
    const after = await getSnapshot(client);
    for (const [k, v] of Object.entries(after)) {
      console.log(`  ${k}: ${k.includes('amount') ? '$' + v.toFixed(2) : v}`);
    }

    // ─── DELTA VERIFICATION ───
    console.log('\n=== DELTA VERIFICATION ===');
    const checks = [
      { name: 'pay_periods', expected: 1, actual: after.pay_periods - before.pay_periods },
      { name: 'payout_batches', expected: 1, actual: after.payout_batches - before.payout_batches },
      { name: 'payout_batch_items', expected: EXPECTED_AGENTS, actual: after.payout_batch_items - before.payout_batch_items },
      { name: 'producer_statements', expected: EXPECTED_AGENTS, actual: after.producer_statements - before.producer_statements },
      { name: 'producer_statement_lines', expected: EXPECTED_ROWS, actual: after.producer_statement_lines - before.producer_statement_lines },
      { name: 'disbursements (ZERO)', expected: 0, actual: after.disbursements - before.disbursements },
      { name: 'disbursement_allocations (ZERO)', expected: 0, actual: after.disbursement_allocations - before.disbursement_allocations },
      { name: 'payout_status_PAID (unchanged)', expected: 0, actual: after.payout_status_PAID - before.payout_status_PAID },
      { name: 'eligible_count (should be 0)', expected: 0, actual: after.eligible_count },
    ];

    let allPass = true;
    for (const check of checks) {
      const isDirect = check.name.includes('unchanged') || check.name.includes('ZERO') || check.name.includes('should be');
      const pass = check.actual === check.expected;
      const label = isDirect
        ? `${check.actual} (expected ${check.expected})`
        : `+${check.actual} (expected +${check.expected})`;
      console.log(`  ${pass ? '✅' : '❌'} ${check.name}: ${label}`);
      if (!pass) allPass = false;
    }

    // payout_status_PAID should still be exactly 75 (historical)
    console.log(`  ${after.payout_status_PAID === 75 ? '✅' : '❌'} payout_status_PAID total: ${after.payout_status_PAID} (expected 75 historical only)`);
    if (after.payout_status_PAID !== 75) allPass = false;

    // Safety checks
    console.log('\n=== SAFETY CHECKS ===');

    const { rows: [pdCheck] } = await client.query("SELECT COUNT(*) FROM policy_commissions WHERE commission_status = 'POST_DATED' AND payout_status = 'PAID'");
    console.log(`  ${parseInt(pdCheck.count) === 0 ? '✅' : '❌'} POST_DATED with PAID: ${pdCheck.count}`);
    if (parseInt(pdCheck.count) !== 0) allPass = false;

    const { rows: [pendCheck] } = await client.query("SELECT COUNT(*) FROM policy_commissions WHERE commission_status = 'PENDING' AND payout_status = 'PAID'");
    console.log(`  ${parseInt(pendCheck.count) === 0 ? '✅' : '❌'} PENDING with PAID: ${pendCheck.count}`);
    if (parseInt(pendCheck.count) !== 0) allPass = false;

    const { rows: [cbCheck] } = await client.query("SELECT COUNT(*) FROM policy_commissions WHERE commission_status = 'CHARGEBACK' AND payout_status = 'PAID'");
    console.log(`  ${parseInt(cbCheck.count) === 0 ? '✅' : '❌'} CHARGEBACK with PAID: ${cbCheck.count}`);
    if (parseInt(cbCheck.count) !== 0) allPass = false;

    const { rows: [heldCheck] } = await client.query(`
      SELECT COUNT(*) FROM producer_statement_lines psl
      JOIN policy_commissions pc ON psl.policy_commission_id = pc.id
      WHERE pc.payout_status = 'HELD'
    `);
    console.log(`  ${parseInt(heldCheck.count) === 0 ? '✅' : '❌'} HELD in statement lines: ${heldCheck.count}`);
    if (parseInt(heldCheck.count) !== 0) allPass = false;

    // Verify no new disbursements
    const { rows: [disbCheck] } = await client.query(`SELECT COUNT(*) FROM disbursements WHERE payout_batch_id = $1`, [payoutBatchId]);
    console.log(`  ${parseInt(disbCheck.count) === 0 ? '✅' : '❌'} disbursements for live batch: ${disbCheck.count}`);
    if (parseInt(disbCheck.count) !== 0) allPass = false;

    // Verify batch is DRAFT
    const { rows: [batchStatus] } = await client.query(`SELECT status FROM payout_batches WHERE id = $1`, [payoutBatchId]);
    console.log(`  ${batchStatus.status === 'DRAFT' ? '✅' : '❌'} batch status: ${batchStatus.status} (expected DRAFT)`);
    if (batchStatus.status !== 'DRAFT') allPass = false;

    // ─── WIRE EXPORT PREVIEW ───
    console.log('\n═══════════════════════════════════════════════════════════════════');
    console.log('  WIRE / PAYMENT EXPORT PREVIEW — DRAFT');
    console.log('  Pay Period: First Live Agent Payroll 2026-05-25 to 2026-05-29');
    console.log('  Status: DRAFT — PENDING FINANCE REVIEW');
    console.log('═══════════════════════════════════════════════════════════════════');
    let grandTotal = 0;
    for (const agent of wireExport) {
      console.log(`\n  PAYEE: ${agent.agent}`);
      console.log('  ─────────────────────────────────────────────────');
      for (const line of agent.lines) {
        console.log(`    ${line.client.padEnd(25)} | ${line.carrier.padEnd(15)} | ${line.policy} | AP $${line.premium.toFixed(2).padStart(10)} | Comm $${line.commission.toFixed(2).padStart(8)}`);
      }
      console.log(`  ${''.padEnd(25)}   ${''.padEnd(15)}   ${''.padEnd(8)}   ${''.padEnd(14)} | TOTAL $${agent.total.toFixed(2).padStart(8)}`);
      grandTotal += agent.total;
    }
    console.log('\n  ─────────────────────────────────────────────────');
    console.log(`  GRAND TOTAL: $${grandTotal.toFixed(2)}`);
    console.log(`  AGENTS: ${wireExport.length}`);
    console.log(`  COMMISSIONS: ${eligible.length}`);
    console.log('  PAYMENT METHOD: External bank transfer (ACH/Wire)');
    console.log('  STATUS: AWAITING FINANCE APPROVAL — DO NOT PAY YET');
    console.log('═══════════════════════════════════════════════════════════════════');

    // ─── COMMIT OR ROLLBACK ───
    if (allPass) {
      await client.query('COMMIT');
      console.log('\n✅ TRANSACTION COMMITTED — Draft batch created');
    } else {
      await client.query('ROLLBACK');
      console.log('\n❌ TRANSACTION ROLLED BACK — verification checks failed');
    }

    console.log('\n=== CREATED IDs ===');
    console.log('Pay Period ID:    ' + payPeriodId);
    console.log('Payout Batch ID:  ' + payoutBatchId);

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
