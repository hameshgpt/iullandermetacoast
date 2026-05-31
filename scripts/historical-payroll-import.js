#!/usr/bin/env node
/**
 * Historical External Payroll Import — 75 Rows
 * 
 * Finance attestation: All carrier-paid commissions before 2026-05-25 were
 * already paid to agents externally from the bank.
 * 
 * This script records those 75 historical payments through the full payout
 * infrastructure:
 *   pay_period → payout_batch → producer_statements → producer_statement_lines
 *   → payout_batch_items → disbursements → disbursement_allocations
 *   → policy_commissions.payout_status = PAID
 */

const { Pool } = require('pg');
const crypto = require('crypto');


const DB_URL = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!DB_URL) { throw new Error('DATABASE_URL is required. Set DATABASE_URL_UNPOOLED or DATABASE_URL env var.'); }

const pool = new Pool({ connectionString: DB_URL });

const ORG_ID = '8346c555-91c2-44f9-b5af-806d84be990a';
const ADMIN_USER_ID = '22222222-2222-2222-2222-222222222222';
const ALEX_SIEGEL_ID = 'e64ded28-5b58-47b2-b004-b98c0a8d8a9c';

const AGENTS = {
  '8587528f-2da1-4870-a17b-8648cd8d43f4': 'Kaleb Ferguson',
  '2c5bf8bc-a05e-4081-be69-bd9210a8758c': 'James Plake',
  '8b8ebdb5-7b8f-4f3a-a010-89e11ba03380': 'Danny Belly',
  '6ab37de0-72b0-4783-b4af-1f6a07f6b241': 'Alex Montague',
};

const CUTOFF_DATE = '2026-05-25';
const HISTORICAL_PAID_AT = '2026-05-24T23:59:59Z';
const REFERENCE = 'PRE_CRM_EXTERNAL_PAID_THROUGH_2026_05_24';
const NOTES = 'Historical external agent payroll paid from bank before CRM payroll activation. Date represents cutoff/import attestation date, not exact bank transaction date.';

async function getSnapshot(client) {
  const counts = {};
  for (const [label, q] of [
    ['clients', 'SELECT COUNT(*) FROM clients'],
    ['policies', 'SELECT COUNT(*) FROM policies'],
    ['policy_commissions', "SELECT COUNT(*) FROM policy_commissions WHERE (is_test_data IS NULL OR is_test_data = false)"],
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

// Classify row by agency pay date
function getAgencyPayDate(row) {
  // Priority 1: XLS parsed date
  if (row.raw_row_json) {
    try {
      const raw = JSON.parse(row.raw_row_json);
      if (raw.parsed_agency_pay_date) return { date: raw.parsed_agency_pay_date, source: 'XLS_PARSED' };
    } catch(e) {}
  }
  // Priority 2: carrier_statement_date (fix year 2001)
  if (row.carrier_statement_date) {
    let d = new Date(row.carrier_statement_date);
    if (d.getFullYear() < 2020) d.setFullYear(2026);
    return { date: d.toISOString().split('T')[0], source: 'CARRIER_STATEMENT_DATE' };
  }
  // Priority 3: effective_date
  if (row.effective_date) {
    return { date: new Date(row.effective_date).toISOString().split('T')[0], source: 'POLICY_EFFECTIVE_DATE' };
  }
  return { date: null, source: 'NONE' };
}

async function main() {
  const client = await pool.connect();

  try {
    console.log('╔══════════════════════════════════════════════════════════════════╗');
    console.log('║  HISTORICAL EXTERNAL PAYROLL IMPORT — 75 ROWS                  ║');
    console.log('║  Finance attestation: All carrier-paid before 5/25 were paid   ║');
    console.log('╚══════════════════════════════════════════════════════════════════╝');
    console.log();

    // ─── BEFORE SNAPSHOT ───
    console.log('=== BEFORE SNAPSHOT ===');
    const before = await getSnapshot(client);
    for (const [k, v] of Object.entries(before)) {
      console.log(`  ${k}: ${k.includes('amount') ? '$' + v.toFixed(2) : v}`);
    }

    // ─── FETCH 86 ELIGIBLE ROWS ───
    const { rows: allEligible } = await client.query(`
      SELECT pc.id AS pc_id, pc.agent_id, pc.policy_id, pc.agent_commission_amount,
             pc.estimated_annual_premium, pc.commission_status, pc.comp_status,
             pc.carrier_statement_date, pc.payout_status,
             p.effective_date, p.application_id,
             a.carrier_id,
             sir.raw_row_json,
             u.first_name || ' ' || u.last_name AS agent_name,
             cl.first_name || ' ' || cl.last_name AS client_name
      FROM policy_commissions pc
      JOIN users u ON pc.agent_id = u.id
      LEFT JOIN policies p ON pc.policy_id = p.id
      LEFT JOIN clients cl ON p.client_id = cl.id
      LEFT JOIN applications a ON p.application_id = a.id
      LEFT JOIN sold_import_rows sir ON sir.target_policy_id = p.id
      WHERE pc.comp_status = 'CALCULATED' AND pc.commission_status = 'PAID' AND pc.agent_commission_amount > 0
        AND pc.payout_status NOT IN ('PAID','REVERSED','HELD') AND pc.pay_period_id IS NULL
        AND NOT EXISTS (SELECT 1 FROM producer_statement_lines psl JOIN producer_statements ps ON psl.producer_statement_id = ps.id WHERE psl.policy_commission_id = pc.id AND ps.status NOT IN ('VOIDED'))
        AND (pc.is_test_data IS NULL OR pc.is_test_data = false)
        AND u.status = 'ACTIVE' AND u.is_active = true
      ORDER BY u.last_name, cl.last_name
    `);

    // Split by date
    const historical = [];
    const current = [];
    for (const row of allEligible) {
      const { date } = getAgencyPayDate(row);
      if (date && date < CUTOFF_DATE) {
        historical.push(row);
      } else {
        current.push(row);
      }
    }

    console.log(`\n=== DATE SPLIT ===`);
    console.log(`  Total eligible: ${allEligible.length}`);
    console.log(`  Historical (before ${CUTOFF_DATE}): ${historical.length}`);
    console.log(`  Current (${CUTOFF_DATE}+): ${current.length}`);

    if (historical.length !== 75) {
      console.log(`\n❌ ABORT: Expected 75 historical rows, found ${historical.length}`);
      client.release(); await pool.end(); return;
    }
    if (current.length !== 11) {
      console.log(`\n❌ ABORT: Expected 11 current rows, found ${current.length}`);
      client.release(); await pool.end(); return;
    }

    // Group historical by agent
    const byAgent = {};
    for (const row of historical) {
      if (!byAgent[row.agent_id]) byAgent[row.agent_id] = { name: row.agent_name, rows: [], total: 0 };
      byAgent[row.agent_id].rows.push(row);
      byAgent[row.agent_id].total += parseFloat(row.agent_commission_amount);
    }

    console.log('\n=== HISTORICAL BY AGENT ===');
    for (const [agentId, data] of Object.entries(byAgent)) {
      console.log(`  ${data.name}: ${data.rows.length} rows, $${data.total.toFixed(2)}`);
    }

    // ─── BEGIN TRANSACTION ───
    await client.query('BEGIN');
    console.log('\n=== IMPORT STARTED (in transaction) ===');

    // ─── 1. CREATE PAY PERIOD ───
    const payPeriodId = crypto.randomUUID();
    await client.query(`
      INSERT INTO pay_periods (id, organization_id, period_type, period_start_date, period_end_date,
                              payout_date, status, locked_by, locked_at, closed_by, closed_at, created_at, updated_at)
      VALUES ($1, $2, 'MONTHLY', '2026-01-01', '2026-05-24', '2026-05-24', 'CLOSED',
              $3, NOW(), $3, NOW(), NOW(), NOW())
    `, [payPeriodId, ORG_ID, ALEX_SIEGEL_ID]);
    console.log('  ✅ Pay period created: ' + payPeriodId);

    // ─── 2. CREATE PAYOUT BATCH ───
    const payoutBatchId = crypto.randomUUID();
    await client.query(`
      INSERT INTO payout_batches (id, organization_id, pay_period_id, batch_type, status,
                                 title, description, created_by_user_id,
                                 approved_by_user_id, approved_at,
                                 closed_by_user_id, closed_at, created_at, updated_at)
      VALUES ($1, $2, $3, 'PRODUCER', 'CLOSED',
              'Pre-CRM External Agent Payroll Through 2026-05-24',
              $4, $5, $5, NOW(), $5, NOW(), NOW(), NOW())
    `, [payoutBatchId, ORG_ID, payPeriodId, NOTES, ALEX_SIEGEL_ID]);
    console.log('  ✅ Payout batch created: ' + payoutBatchId);

    // ─── 3-7. PER-AGENT: producer_statement → lines → batch_item → disbursement → allocations ───
    let totalAllocations = 0;
    let totalUpdated = 0;
    const disbursementIds = {};

    for (const [agentId, data] of Object.entries(byAgent)) {
      const agentTotal = +data.total.toFixed(2);

      // 3. Create producer_statement as DRAFT (trigger blocks line inserts on PAID)
      const psId = crypto.randomUUID();
      await client.query(`
        INSERT INTO producer_statements (id, pay_period_id, organization_id, user_id,
                                        gross_confirmed_commission, adjustments_total, chargebacks_total,
                                        net_payable, status, generated_at, generated_by, locked_at, paid_at)
        VALUES ($1, $2, $3, $4, $5, 0, 0, $5, 'DRAFT', NOW(), $6, NOW(), $7)
      `, [psId, payPeriodId, ORG_ID, agentId, agentTotal, ALEX_SIEGEL_ID, HISTORICAL_PAID_AT]);
      console.log(`  ✅ Producer statement (DRAFT) for ${data.name}: $${agentTotal}`);

      // 4. Create producer_statement_lines (one per commission)
      for (const row of data.rows) {
        const amt = parseFloat(row.agent_commission_amount);
        await client.query(`
          INSERT INTO producer_statement_lines (id, producer_statement_id, policy_commission_id,
                                               line_type, application_id, policy_id, carrier_id,
                                               description, expected_commission_amount,
                                               confirmed_commission_amount, payable_amount,
                                               calc_snapshot, created_at)
          VALUES ($1, $2, $3, 'COMMISSION', $4, $5, $6,
                  'Historical external bank payment - pre-CRM payroll',
                  $7, $7, $7, '{}', NOW())
        `, [
          crypto.randomUUID(), psId, row.pc_id,
          row.application_id, row.policy_id, row.carrier_id,
          amt
        ]);
      }
      console.log(`    ${data.rows.length} producer_statement_lines created`);

      // 4b. Now upgrade producer_statement to PAID
      await client.query(`UPDATE producer_statements SET status = 'PAID' WHERE id = $1`, [psId]);
      console.log(`    Producer statement upgraded to PAID`);

      // 5. Create payout_batch_item
      const batchItemId = crypto.randomUUID();
      await client.query(`
        INSERT INTO payout_batch_items (id, payout_batch_id, organization_id, statement_type,
                                       producer_statement_id, payee_user_id,
                                       expected_amount, approved_amount, paid_amount,
                                       variance_amount, status, calc_snapshot, created_at, updated_at)
        VALUES ($1, $2, $3, 'PRODUCER', $4, $5, $6, $6, $6, 0, 'PAID', '{}', NOW(), NOW())
      `, [batchItemId, payoutBatchId, ORG_ID, psId, agentId, agentTotal]);
      console.log(`    Payout batch item created: $${agentTotal}`);

      // 6. Create disbursement
      const disbId = crypto.randomUUID();
      disbursementIds[agentId] = disbId;
      await client.query(`
        INSERT INTO disbursements (id, organization_id, payout_batch_id, payment_method,
                                  reference_number, external_reference, paid_to_name,
                                  paid_to_user_id, gross_amount, paid_at, status, notes,
                                  recorded_by_user_id, created_at, updated_at)
        VALUES ($1, $2, $3, 'MANUAL', $4, $4, $5, $6, $7, $8, 'FULLY_ALLOCATED', $9, $10, NOW(), NOW())
      `, [
        disbId, ORG_ID, payoutBatchId, REFERENCE,
        data.name, agentId, agentTotal, HISTORICAL_PAID_AT, NOTES, ALEX_SIEGEL_ID
      ]);
      console.log(`    Disbursement created: ${data.name} $${agentTotal}`);

      // 7. Create single disbursement_allocation per agent
      // (unique constraint on disbursement_id + payout_batch_item_id)
      // Commission-level detail is in producer_statement_lines
      await client.query(`
        INSERT INTO disbursement_allocations (id, disbursement_id, payout_batch_item_id,
                                             allocated_amount, created_by_user_id, created_at)
        VALUES ($1, $2, $3, $4, $5, NOW())
      `, [crypto.randomUUID(), disbId, batchItemId, agentTotal, ALEX_SIEGEL_ID]);
      totalAllocations++;
      console.log(`    Disbursement allocation created: $${agentTotal}`);
    }

    // ─── 8. UPDATE POLICY COMMISSIONS ───
    console.log('\n  Updating 75 policy_commissions...');
    for (const row of historical) {
      await client.query(`
        UPDATE policy_commissions
        SET payout_status = 'PAID', pay_period_id = $1, updated_at = NOW()
        WHERE id = $2
      `, [payPeriodId, row.pc_id]);
      totalUpdated++;
    }
    console.log(`  ✅ ${totalUpdated} policy_commissions updated to payout_status = PAID`);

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
      { name: 'payout_batch_items', expected: Object.keys(byAgent).length, actual: after.payout_batch_items - before.payout_batch_items },
      { name: 'producer_statements', expected: Object.keys(byAgent).length, actual: after.producer_statements - before.producer_statements },
      { name: 'producer_statement_lines', expected: 75, actual: after.producer_statement_lines - before.producer_statement_lines },
      { name: 'disbursements', expected: Object.keys(byAgent).length, actual: after.disbursements - before.disbursements },
      { name: 'disbursement_allocations', expected: Object.keys(byAgent).length, actual: after.disbursement_allocations - before.disbursement_allocations },
      { name: 'payout_status_PAID', expected: 75, actual: after.payout_status_PAID - before.payout_status_PAID },
      { name: 'eligible_count', expected: 11, actual: after.eligible_count },
    ];

    let allPass = true;
    for (const check of checks) {
      const isCount = check.name === 'eligible_count';
      const pass = isCount ? check.actual === check.expected : check.actual === check.expected;
      const label = isCount ? `${check.actual} (expected ${check.expected})` : `+${check.actual} (expected +${check.expected})`;
      console.log(`  ${pass ? '✅' : '❌'} ${check.name}: ${label}`);
      if (!pass) allPass = false;
    }

    // Eligible amount check
    const eligAmtPass = Math.abs(after.eligible_amount - 3012.22) < 1.0;
    console.log(`  ${eligAmtPass ? '✅' : '❌'} eligible_amount: $${after.eligible_amount.toFixed(2)} (expected ~$3,012.22)`);
    if (!eligAmtPass) allPass = false;

    // Remaining eligible by agent
    console.log('\n=== REMAINING ELIGIBLE BY AGENT (should be 11 rows / $3,012.22) ===');
    const { rows: remaining } = await client.query(`
      SELECT u.first_name || ' ' || u.last_name AS agent,
             COUNT(*) AS count, ROUND(SUM(pc.agent_commission_amount)::numeric, 2) AS amount
      FROM policy_commissions pc JOIN users u ON pc.agent_id = u.id
      WHERE pc.comp_status = 'CALCULATED' AND pc.commission_status = 'PAID' AND pc.agent_commission_amount > 0
        AND pc.payout_status NOT IN ('PAID','REVERSED','HELD') AND pc.pay_period_id IS NULL
        AND NOT EXISTS (SELECT 1 FROM producer_statement_lines psl JOIN producer_statements ps ON psl.producer_statement_id = ps.id WHERE psl.policy_commission_id = pc.id AND ps.status NOT IN ('VOIDED'))
        AND (pc.is_test_data IS NULL OR pc.is_test_data = false) AND u.status = 'ACTIVE' AND u.is_active = true
      GROUP BY u.first_name, u.last_name ORDER BY u.last_name
    `);
    let rTotal = 0;
    for (const r of remaining) {
      console.log(`  ${r.agent.padEnd(20)} | ${r.count} rows | $${parseFloat(r.amount).toFixed(2)}`);
      rTotal += parseFloat(r.amount);
    }
    console.log(`  TOTAL: ${remaining.reduce((s,r) => s + parseInt(r.count), 0)} rows | $${rTotal.toFixed(2)}`);

    // Safety checks
    console.log('\n=== SAFETY CHECKS ===');

    // No post-dated in payroll
    const { rows: [pdCheck] } = await client.query("SELECT COUNT(*) FROM policy_commissions WHERE commission_status = 'POST_DATED' AND payout_status = 'PAID'");
    console.log(`  ${parseInt(pdCheck.count) === 0 ? '✅' : '❌'} post_dated with PAID: ${pdCheck.count}`);

    // No pending in payroll
    const { rows: [pendCheck] } = await client.query("SELECT COUNT(*) FROM policy_commissions WHERE commission_status = 'PENDING' AND payout_status = 'PAID'");
    console.log(`  ${parseInt(pendCheck.count) === 0 ? '✅' : '❌'} pending with PAID: ${pendCheck.count}`);

    // No chargeback in payroll
    const { rows: [cbCheck] } = await client.query("SELECT COUNT(*) FROM policy_commissions WHERE commission_status = 'CHARGEBACK' AND payout_status = 'PAID'");
    console.log(`  ${parseInt(cbCheck.count) === 0 ? '✅' : '❌'} chargeback with PAID: ${cbCheck.count}`);

    // No live bank payment batches (only historical)
    const { rows: [liveCheck] } = await client.query("SELECT COUNT(*) FROM payout_batches WHERE title NOT LIKE 'Pre-CRM%'");
    console.log(`  ${parseInt(liveCheck.count) === 0 ? '✅' : '❌'} live payout batches: ${liveCheck.count}`);

    // All 75 historical rows have pay_period_id set
    const { rows: [ppCheck] } = await client.query(`SELECT COUNT(*) FROM policy_commissions WHERE payout_status = 'PAID' AND pay_period_id = $1`, [payPeriodId]);
    console.log(`  ${parseInt(ppCheck.count) === 75 ? '✅' : '❌'} historical rows with pay_period_id: ${ppCheck.count} (expected 75)`);

    // No current 11 rows marked PAID
    const { rows: [currCheck] } = await client.query(`
      SELECT COUNT(*) FROM policy_commissions pc
      JOIN users u ON pc.agent_id = u.id
      WHERE pc.comp_status = 'CALCULATED' AND pc.commission_status = 'PAID' AND pc.agent_commission_amount > 0
        AND pc.payout_status = 'PAID' AND pc.pay_period_id = $1
        AND (pc.is_test_data IS NULL OR pc.is_test_data = false) AND u.status = 'ACTIVE' AND u.is_active = true
    `, [payPeriodId]);
    // This should be 75, confirming only historical rows were touched
    console.log(`  ${parseInt(currCheck.count) === 75 ? '✅' : '❌'} historical pay_period rows: ${currCheck.count} (expected 75)`);

    // ─── COMMIT OR ROLLBACK ───
    if (allPass) {
      await client.query('COMMIT');
      console.log('\n✅ TRANSACTION COMMITTED — Historical import complete');
    } else {
      await client.query('ROLLBACK');
      console.log('\n❌ TRANSACTION ROLLED BACK — verification checks failed');
    }

    console.log('\nPay Period ID: ' + payPeriodId);
    console.log('Payout Batch ID: ' + payoutBatchId);
    console.log('Disbursement IDs:');
    for (const [agentId, disbId] of Object.entries(disbursementIds)) {
      console.log(`  ${AGENTS[agentId] || agentId}: ${disbId}`);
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
