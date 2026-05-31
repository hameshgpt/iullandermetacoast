#!/usr/bin/env node
/**
 * XLS Staging Import Script — 31 Approved Rows
 * 
 * RULES:
 * - No payout_status = PAID
 * - No payout batches
 * - No disbursements
 * - House rows → HELD / non-commissionable
 * - Row 61 Ada Fogal → NEEDS_REVIEW, not payroll eligible
 * - commission_source = SOLD_SHEET_IMPORTED on all
 * - Raw XLS values preserved in sold_import_rows
 * - Full before/after verification
 */

const { Pool } = require('pg');
const crypto = require('crypto');


const DB_URL = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!DB_URL) { throw new Error('DATABASE_URL is required. Set DATABASE_URL_UNPOOLED or DATABASE_URL env var.'); }

const pool = new Pool({ connectionString: DB_URL });

// ─── Constants ───
const ORG_ID = '8346c555-91c2-44f9-b5af-806d84be990a';       // Meta Coast Direct
const CLIENT_ORG_ID = '11111111-1111-1111-1111-111111111111'; // Client default org
const IMPORT_BATCH_ID = crypto.randomUUID();

const AGENTS = {
  'Kaleb Ferguson':  '8587528f-2da1-4870-a17b-8648cd8d43f4',
  'James Plake':     '2c5bf8bc-a05e-4081-be69-bd9210a8758c',
  'Danny Belly':     '8b8ebdb5-7b8f-4f3a-a010-89e11ba03380',
  'Alex Montague':   '6ab37de0-72b0-4783-b4af-1f6a07f6b241',
};

const CARRIERS = {
  'Americo':         '31308d14-2220-4482-805c-7a8c1075152a',
  'Mutual of Omaha': '38fa7c69-2e4d-45f2-a5b7-d3427ebd20ae',
  'Corebridge':      '54e6b741-a91d-4f0f-9860-39516d729c2d',
};

// Comp engine: top_contract_percent per carrier (FINAL_EXPENSE)
const TOP_CONTRACT = {
  'Americo': 135.0,
  'Mutual of Omaha': 125.0,
  'Corebridge': 132.0,
};

const AGENT_PAYOUT_PCT = 35.0;
const ADVANCE_FRACTION = 0.75; // 9/12 months

// ─── 31 Approved Rows ───
const IMPORT_ROWS = [
  // SAFE_TO_IMPORT_PAID_CARRIER (13)
  { xls_row: 3, first: 'James', last: 'Tietge', phone: '8143973979', carrier: 'Mutual of Omaha', agent: 'James Plake', ap: 3526.44, xls_comm: 925.00, paid_today: 'YES', post_date: '', pay_date_raw: 'PAID 4/3', pay_date_parsed: '2026-04-03', date_confidence: 'HIGH', notes: '', action: 'SAFE_TO_IMPORT_PAID_CARRIER' },
  { xls_row: 61, first: 'Ada', last: 'Fogal', phone: '3308060605', carrier: 'Americo', agent: 'James Plake', ap: 0, xls_comm: 321.86, paid_today: 'YES', post_date: '', pay_date_raw: 'paid 4/9', pay_date_parsed: '2026-04-09', date_confidence: 'HIGH', notes: '', action: 'SAFE_TO_IMPORT_PAID_CARRIER' },
  { xls_row: 251, first: 'CARRIE L', last: 'JENKINS', phone: '4054124001', carrier: 'Americo', agent: 'Alex Montague', ap: 1048.80, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: 'paid 5/28 at 135%', pay_date_parsed: '2026-05-28', date_confidence: 'HIGH', notes: 'at 135%', action: 'SAFE_TO_IMPORT_PAID_CARRIER' },
  { xls_row: 252, first: 'RICKEY L', last: 'LANE', phone: '2292320929', carrier: 'Americo', agent: 'Alex Montague', ap: 925.44, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: 'paid 5/28 at 125%', pay_date_parsed: '2026-05-28', date_confidence: 'HIGH', notes: 'at 125%', action: 'SAFE_TO_IMPORT_PAID_CARRIER' },
  { xls_row: 254, first: 'Theresa', last: 'Richardson', phone: '9806253660', carrier: 'Americo', agent: 'James Plake', ap: 1813.32, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: 'paid 5/28 at 135%', pay_date_parsed: '2026-05-28', date_confidence: 'HIGH', notes: 'at 135%', action: 'SAFE_TO_IMPORT_PAID_CARRIER' },
  { xls_row: 256, first: 'Wanda', last: 'Murphy', phone: '7703121618', carrier: 'Americo', agent: 'Danny Belly', ap: 669.00, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: 'paid 5/28 at 135%', pay_date_parsed: '2026-05-28', date_confidence: 'HIGH', notes: 'at 135%', action: 'SAFE_TO_IMPORT_PAID_CARRIER' },
  { xls_row: 260, first: 'Jean', last: 'Lubin', phone: '7864001261', carrier: 'Americo', agent: 'Kaleb Ferguson', ap: 1799.64, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: 'paid 5/28 at 135%', pay_date_parsed: '2026-05-28', date_confidence: 'HIGH', notes: 'at 135%', action: 'SAFE_TO_IMPORT_PAID_CARRIER' },
  { xls_row: 262, first: 'Shirley', last: 'Day', phone: '9126583050', carrier: 'Americo', agent: 'Danny Belly', ap: 843.00, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: 'paid 5/28 at 135%', pay_date_parsed: '2026-05-28', date_confidence: 'HIGH', notes: 'at 135%', action: 'SAFE_TO_IMPORT_PAID_CARRIER' },
  { xls_row: 265, first: 'Evangeline', last: 'Williams', phone: '2292291363', carrier: 'Americo', agent: 'Danny Belly', ap: 1500.00, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: 'paid 5/28 135%', pay_date_parsed: '2026-05-28', date_confidence: 'HIGH', notes: '135%', action: 'SAFE_TO_IMPORT_PAID_CARRIER' },
  { xls_row: 278, first: 'Ashley', last: 'Gravely', phone: '8283619808', carrier: 'Americo', agent: 'Kaleb Ferguson', ap: 493.92, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: 'paid 5/29 at 130%', pay_date_parsed: '2026-05-29', date_confidence: 'HIGH', notes: 'at 130%', action: 'SAFE_TO_IMPORT_PAID_CARRIER' },
  { xls_row: 279, first: 'Velma', last: 'Alford', phone: '2139450365', carrier: 'Americo', agent: 'Kaleb Ferguson', ap: 598.80, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: 'paid 5/29 at 90%', pay_date_parsed: '2026-05-29', date_confidence: 'HIGH', notes: 'at 90%', action: 'SAFE_TO_IMPORT_PAID_CARRIER' },
  { xls_row: 281, first: 'Michelle', last: 'Reyna', phone: '9256588111', carrier: 'Americo', agent: 'Danny Belly', ap: 1080.00, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: 'paid 5/29 at 130%', pay_date_parsed: '2026-05-29', date_confidence: 'HIGH', notes: 'at 130%', action: 'SAFE_TO_IMPORT_PAID_CARRIER' },
  { xls_row: 282, first: 'Stephanie', last: 'Montague', phone: '2679719277', carrier: 'Americo', agent: 'Kaleb Ferguson', ap: 703.20, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: 'paid 5/29 at 130%', pay_date_parsed: '2026-05-29', date_confidence: 'HIGH', notes: 'at 130%', action: 'SAFE_TO_IMPORT_PAID_CARRIER' },

  // SAFE_TO_IMPORT_PENDING (14)
  { xls_row: 51, first: 'Adam', last: 'Stdenis', phone: '6036100620', carrier: 'Americo', agent: 'Kaleb Ferguson', ap: 1800.00, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: '', pay_date_parsed: null, date_confidence: 'NONE', notes: '', action: 'SAFE_TO_IMPORT_PENDING' },
  { xls_row: 257, first: 'LISA', last: 'RICHMOND', phone: '7062952000', carrier: 'Americo', agent: 'Alex Montague', ap: 819.36, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: '', pay_date_parsed: null, date_confidence: 'NONE', notes: '', action: 'SAFE_TO_IMPORT_PENDING' },
  { xls_row: 263, first: 'KATIA T', last: 'TALLY', phone: '4049875283', carrier: 'Americo', agent: 'Alex Montague', ap: 776.76, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: '', pay_date_parsed: null, date_confidence: 'NONE', notes: '', action: 'SAFE_TO_IMPORT_PENDING' },
  { xls_row: 269, first: 'Billy', last: 'Joyce', phone: '9125367785', carrier: 'Mutual of Omaha', agent: 'Danny Belly', ap: 1290.00, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: '', pay_date_parsed: null, date_confidence: 'NONE', notes: '', action: 'SAFE_TO_IMPORT_PENDING' },
  { xls_row: 271, first: 'Susan', last: 'Morris', phone: '5803170714', carrier: 'Corebridge', agent: 'James Plake', ap: 1461.00, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: '', pay_date_parsed: null, date_confidence: 'NONE', notes: '', action: 'SAFE_TO_IMPORT_PENDING' },
  { xls_row: 272, first: 'Shon', last: 'Akins', phone: '7063395310', carrier: 'Americo', agent: 'James Plake', ap: 483.60, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: '', pay_date_parsed: null, date_confidence: 'NONE', notes: '', action: 'SAFE_TO_IMPORT_PENDING' },
  { xls_row: 273, first: 'Patricia', last: 'Hamilton', phone: '7608435019', carrier: 'Mutual of Omaha', agent: 'Kaleb Ferguson', ap: 835.92, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: '', pay_date_parsed: null, date_confidence: 'NONE', notes: '', action: 'SAFE_TO_IMPORT_PENDING' },
  { xls_row: 277, first: 'JULIA', last: 'CASTRO', phone: '2153379445', carrier: 'Corebridge', agent: 'Alex Montague', ap: 1731.96, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: '', pay_date_parsed: null, date_confidence: 'NONE', notes: '', action: 'SAFE_TO_IMPORT_PENDING' },
  { xls_row: 284, first: 'Tywan', last: 'Wilkerson', phone: '4703826439', carrier: 'Americo', agent: 'Kaleb Ferguson', ap: 1483.68, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: '', pay_date_parsed: null, date_confidence: 'NONE', notes: '', action: 'SAFE_TO_IMPORT_PENDING' },
  { xls_row: 285, first: 'Ronald', last: 'Lane', phone: '7708206035', carrier: 'Americo', agent: 'James Plake', ap: 851.28, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: '', pay_date_parsed: null, date_confidence: 'NONE', notes: '', action: 'SAFE_TO_IMPORT_PENDING' },
  { xls_row: 286, first: 'ANTOINETTE', last: 'MCKNIGHT', phone: '2674983477', carrier: 'Americo', agent: 'Alex Montague', ap: 492.48, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: '', pay_date_parsed: null, date_confidence: 'NONE', notes: '', action: 'SAFE_TO_IMPORT_PENDING' },
  { xls_row: 288, first: 'Jesus', last: 'Mora', phone: '7087351150', carrier: 'Americo', agent: 'Danny Belly', ap: 300.00, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: '', pay_date_parsed: null, date_confidence: 'NONE', notes: '', action: 'SAFE_TO_IMPORT_PENDING' },
  { xls_row: 289, first: 'ANTOINETTE', last: 'MCKNIGHT', phone: '2674983477', carrier: 'Mutual of Omaha', agent: 'Alex Montague', ap: 713.64, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: '', pay_date_parsed: null, date_confidence: 'NONE', notes: '', action: 'SAFE_TO_IMPORT_PENDING' },
  { xls_row: 290, first: 'Carol', last: 'Joseph', phone: '4077259906', carrier: 'Americo', agent: 'Danny Belly', ap: 1968.00, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: '', pay_date_parsed: null, date_confidence: 'NONE', notes: '', action: 'SAFE_TO_IMPORT_PENDING' },

  // SAFE_TO_IMPORT_HOUSE_NON_COMMISSIONABLE (4)
  { xls_row: 47, first: 'Heath', last: 'Allen', phone: '6785248723', carrier: 'Americo', agent: 'HOUSE', ap: 0, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: '', pay_date_parsed: null, date_confidence: 'NONE', notes: '', action: 'SAFE_TO_IMPORT_HOUSE_NON_COMMISSIONABLE' },
  { xls_row: 62, first: 'Debbie', last: 'White', phone: '7078033927', carrier: 'Mutual of Omaha', agent: 'HOUSE', ap: 1200.00, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: '', pay_date_parsed: null, date_confidence: 'NONE', notes: '', action: 'SAFE_TO_IMPORT_HOUSE_NON_COMMISSIONABLE' },
  { xls_row: 63, first: 'LARRY', last: 'WHITE', phone: '7078033927', carrier: 'Corebridge', agent: 'HOUSE', ap: 1766.88, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: 'PAID 4/8', pay_date_parsed: '2026-04-08', date_confidence: 'HIGH', notes: '', action: 'SAFE_TO_IMPORT_HOUSE_NON_COMMISSIONABLE' },
  { xls_row: 67, first: 'Marco', last: '', phone: '8452223700', carrier: 'Mutual of Omaha', agent: 'HOUSE', ap: 3096.36, xls_comm: 0, paid_today: 'YES', post_date: '', pay_date_raw: '', pay_date_parsed: null, date_confidence: 'NONE', notes: '', action: 'SAFE_TO_IMPORT_HOUSE_NON_COMMISSIONABLE' },
];

// ─── Compensation Calculation ───
function calculateCommission(row) {
  const carrier = row.carrier;
  const ap = row.ap;
  const topPct = TOP_CONTRACT[carrier] || 0;

  // Special case: Row 61 Ada Fogal — AP=0, use XLS commission
  if (row.xls_row === 61) {
    return {
      comp_status: 'NEEDS_REVIEW',
      agency_comp_percent: topPct,
      agency_gross_commission: 0,
      agent_commission_percent: AGENT_PAYOUT_PCT,
      agent_advance_months: 9,
      agent_commission_amount: row.xls_comm, // $321.86 from XLS
      agency_net_override_spread: 0,
      review_reason: 'AP_ZERO_XLS_COMMISSION_REQUIRES_REVIEW',
    };
  }

  // House rows — non-commissionable
  if (row.agent === 'HOUSE') {
    return {
      comp_status: 'NEEDS_REVIEW',
      agency_comp_percent: topPct,
      agency_gross_commission: ap > 0 ? +(ap * topPct / 100).toFixed(2) : 0,
      agent_commission_percent: 0,
      agent_advance_months: 0,
      agent_commission_amount: 0,
      agency_net_override_spread: ap > 0 ? +(ap * topPct / 100).toFixed(2) : 0,
      review_reason: 'HOUSE_ACCOUNT_NON_COMMISSIONABLE',
    };
  }

  // Normal calculation
  if (ap <= 0 || topPct <= 0) {
    return {
      comp_status: 'NEEDS_REVIEW',
      agency_comp_percent: topPct,
      agency_gross_commission: 0,
      agent_commission_percent: AGENT_PAYOUT_PCT,
      agent_advance_months: 9,
      agent_commission_amount: 0,
      agency_net_override_spread: 0,
      review_reason: ap <= 0 ? 'ZERO_ANNUAL_PREMIUM' : 'NO_CARRIER_CONTRACT',
    };
  }

  const agencyGross = +(ap * topPct / 100).toFixed(2);
  const agentComm = +(ap * ADVANCE_FRACTION * (AGENT_PAYOUT_PCT / 100)).toFixed(2);
  const override = +(agencyGross - agentComm).toFixed(2);

  return {
    comp_status: 'CALCULATED',
    agency_comp_percent: topPct,
    agency_gross_commission: agencyGross,
    agent_commission_percent: AGENT_PAYOUT_PCT,
    agent_advance_months: 9,
    agent_commission_amount: agentComm,
    agency_net_override_spread: override,
    review_reason: 'IMPORTED_SOLD_SHEET_BACKFILL',
  };
}

function genPolicyNumber() {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

function normalizePhone(p) {
  return p ? p.replace(/\D/g, '') : '';
}

// ─── Before Snapshot Query ───
async function getSnapshot(client) {
  const counts = {};
  for (const [label, q] of [
    ['clients', 'SELECT COUNT(*) FROM clients'],
    ['policies', 'SELECT COUNT(*) FROM policies'],
    ['policy_commissions', "SELECT COUNT(*) FROM policy_commissions WHERE (is_test_data IS NULL OR is_test_data = false)"],
    ['payout_batches', 'SELECT COUNT(*) FROM payout_batches'],
    ['disbursements', 'SELECT COUNT(*) FROM disbursements'],
    ['payout_status_PAID', "SELECT COUNT(*) FROM policy_commissions WHERE payout_status = 'PAID'"],
  ]) {
    const { rows: [r] } = await client.query(q);
    counts[label] = parseInt(r.count);
  }

  const { rows: [pq] } = await client.query(`
    SELECT 
      COUNT(*) FILTER (WHERE pc.comp_status = 'CALCULATED' AND pc.commission_status = 'PAID' AND pc.agent_commission_amount > 0 
        AND pc.payout_status NOT IN ('PAID','REVERSED','HELD') AND pc.pay_period_id IS NULL
        AND NOT EXISTS (SELECT 1 FROM producer_statement_lines psl JOIN producer_statements ps ON psl.producer_statement_id = ps.id WHERE psl.policy_commission_id = pc.id AND ps.status NOT IN ('VOIDED'))
        AND (pc.is_test_data IS NULL OR pc.is_test_data = false)
        AND u.status = 'ACTIVE' AND u.is_active = true) AS eligible_active,
      COALESCE(SUM(pc.agent_commission_amount) FILTER (WHERE pc.comp_status = 'CALCULATED' AND pc.commission_status = 'PAID' AND pc.agent_commission_amount > 0 
        AND pc.payout_status NOT IN ('PAID','REVERSED','HELD') AND pc.pay_period_id IS NULL
        AND NOT EXISTS (SELECT 1 FROM producer_statement_lines psl JOIN producer_statements ps ON psl.producer_statement_id = ps.id WHERE psl.policy_commission_id = pc.id AND ps.status NOT IN ('VOIDED'))
        AND (pc.is_test_data IS NULL OR pc.is_test_data = false)
        AND u.status = 'ACTIVE' AND u.is_active = true), 0) AS eligible_amount,
      COUNT(*) FILTER (WHERE pc.payout_status = 'HELD') AS held,
      COUNT(*) FILTER (WHERE pc.payout_status = 'HELD' AND pc.review_reason IS NOT NULL AND pc.review_reason LIKE '%ADMIN%') AS excluded,
      COUNT(*) FILTER (WHERE pc.commission_status = 'POST_DATED') AS post_dated,
      COUNT(*) FILTER (WHERE pc.commission_status = 'CHARGEBACK') AS chargeback,
      COUNT(*) FILTER (WHERE pc.commission_status = 'PAID') AS carrier_paid,
      COUNT(*) FILTER (WHERE pc.commission_status = 'PENDING') AS pending
    FROM policy_commissions pc
    JOIN users u ON pc.agent_id = u.id
    WHERE (pc.is_test_data IS NULL OR pc.is_test_data = false)
  `);

  counts.eligible_active = parseInt(pq.eligible_active);
  counts.eligible_amount = parseFloat(pq.eligible_amount);
  counts.held = parseInt(pq.held);
  counts.excluded = parseInt(pq.excluded);
  counts.post_dated = parseInt(pq.post_dated);
  counts.chargeback = parseInt(pq.chargeback);
  counts.carrier_paid = parseInt(pq.carrier_paid);
  counts.pending = parseInt(pq.pending);

  return counts;
}

// ─── Main Import ───
async function main() {
  const client = await pool.connect();
  
  try {
    console.log('╔══════════════════════════════════════════════════════╗');
    console.log('║  XLS STAGING IMPORT — 31 ROWS                      ║');
    console.log('║  Batch ID: ' + IMPORT_BATCH_ID.substring(0,25) + '...        ║');
    console.log('╚══════════════════════════════════════════════════════╝');
    console.log();

    // ─── BEFORE SNAPSHOT ───
    console.log('=== BEFORE SNAPSHOT ===');
    const before = await getSnapshot(client);
    for (const [k, v] of Object.entries(before)) {
      console.log(`  ${k}: ${typeof v === 'number' && k.includes('amount') ? '$' + v.toFixed(2) : v}`);
    }

    // ─── DUPLICATE CHECK ───
    console.log('\n=== PRE-IMPORT DUPLICATE CHECK ===');
    let dupeCount = 0;
    for (const row of IMPORT_ROWS) {
      const phone10 = normalizePhone(row.phone).slice(-10);
      if (phone10) {
        const { rows } = await client.query(
          'SELECT id, first_name, last_name FROM clients WHERE phone LIKE $1',
          [`%${phone10}`]
        );
        if (rows.length > 0) {
          console.log(`  ⚠ Row ${row.xls_row}: Phone ${phone10} matches existing client: ${rows[0].first_name} ${rows[0].last_name}`);
          dupeCount++;
        }
      }
    }
    if (dupeCount > 0) {
      console.log(`\n❌ ABORT: ${dupeCount} potential duplicates found. Resolve before import.`);
      await client.release();
      await pool.end();
      return;
    }
    console.log('  ✅ 0 duplicates found. Safe to proceed.');

    // ─── BEGIN TRANSACTION ───
    await client.query('BEGIN');
    console.log('\n=== IMPORT STARTED (in transaction) ===');

    // Create the sold_import_batches parent record (FK requirement)
    await client.query(`
      INSERT INTO sold_import_batches (id, uploaded_by_id, filename, status, row_count, created_at)
      VALUES ($1, '22222222-2222-2222-2222-222222222222', 'xls_staging_import_31_rows.csv', 'PROCESSED', 31, NOW())
    `, [IMPORT_BATCH_ID]);
    console.log('  Created sold_import_batches record: ' + IMPORT_BATCH_ID);

    const results = [];
    // Track client reuse by phone (ANTOINETTE rows 286+289, Debbie/Larry White rows 62+63)
    const clientsByPhone = {};

    for (const row of IMPORT_ROWS) {
      const agentId = AGENTS[row.agent] || null; // null for HOUSE
      const carrierId = CARRIERS[row.carrier];
      const phone10 = normalizePhone(row.phone);
      const isHouse = row.agent === 'HOUSE';

      // ─── 1. Create or reuse client ───
      let clientId;
      if (clientsByPhone[phone10]) {
        // Reuse client (ANTOINETTE MCKNIGHT case)
        clientId = clientsByPhone[phone10];
        console.log(`  Row ${row.xls_row}: Reusing client for ${row.first} ${row.last} (phone reuse)`);
      } else {
        const { rows: [newClient] } = await client.query(`
          INSERT INTO clients (id, first_name, last_name, phone, phone_normalized, organization_id, 
                              assigned_agent_id, import_batch_id, is_test_data, status, created_at, updated_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, false, 'ACTIVE', NOW(), NOW())
          RETURNING id
        `, [
          crypto.randomUUID(),
          row.first || 'Unknown',
          row.last || 'Unknown',
          phone10,
          phone10 ? '+1' + phone10.slice(-10) : null,
          CLIENT_ORG_ID,
          isHouse ? null : agentId,
          IMPORT_BATCH_ID,
        ]);
        clientId = newClient.id;
        clientsByPhone[phone10] = clientId;
      }

      // ─── 2. Create application ───
      const appId = crypto.randomUUID();
      await client.query(`
        INSERT INTO applications (id, client_id, agent_id, carrier_id, product_type, status,
                                 annual_premium, payment_timing, organization_id, 
                                 is_eligible_for_ranking, needs_agent_action, needs_ops_action,
                                 import_batch_id, created_at, updated_at)
        VALUES ($1, $2, $3, $4, 'FINAL_EXPENSE', 'ISSUED', $5, 'PAID_TODAY', $6, true, false, false, $7, NOW(), NOW())
      `, [
        appId,
        clientId,
        isHouse ? Object.values(AGENTS)[0] : agentId, // HOUSE → assign to Kaleb for app record
        carrierId,
        row.ap,
        ORG_ID,
        IMPORT_BATCH_ID,
      ]);

      // ─── 3. Create policy ───
      const policyId = crypto.randomUUID();
      const policyNumber = genPolicyNumber();
      await client.query(`
        INSERT INTO policies (id, application_id, client_id, agent_id, carrier_id, policy_number,
                             status, effective_date, annual_premium, organization_id,
                             import_batch_id, is_test_data, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, 'ACTIVE', $7, $8, $9, $10, false, NOW(), NOW())
      `, [
        policyId,
        appId,
        clientId,
        isHouse ? Object.values(AGENTS)[0] : agentId,
        carrierId,
        policyNumber,
        row.pay_date_parsed || new Date().toISOString().split('T')[0],
        row.ap,
        ORG_ID,
        IMPORT_BATCH_ID,
      ]);

      // ─── 4. Calculate commission ───
      const comp = calculateCommission(row);

      // ─── 5. Determine statuses ───
      let commissionStatus, payoutStatus;
      if (isHouse) {
        commissionStatus = row.pay_date_raw ? 'PAID' : 'PENDING';
        payoutStatus = 'HELD';
      } else if (row.action === 'SAFE_TO_IMPORT_PAID_CARRIER') {
        commissionStatus = 'PAID';
        payoutStatus = 'EXPECTED';
      } else {
        commissionStatus = 'PENDING';
        payoutStatus = 'EXPECTED';
      }

      // ─── 6. Create policy_commission ───
      const commId = crypto.randomUUID();
      await client.query(`
        INSERT INTO policy_commissions (
          id, policy_id, agent_id, estimated_annual_premium, paid_commission,
          commission_status, agency_comp_percent, agency_gross_commission,
          agent_commission_percent, agent_advance_months, agent_commission_amount,
          agency_net_override_spread, comp_status, agent_payout_class,
          organization_id, review_reason, payout_status,
          reconciliation_status, is_test_data, commission_source,
          snapshot_top_contract_percent, snapshot_payout_percent,
          snapshot_contract_assignment_type, snapshot_payout_role,
          has_discrepancy, calculation_version,
          created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, $8,
          $9, $10, $11,
          $12, $13, $14,
          $15, $16, $17,
          'PENDING', false, 'SOLD_SHEET_IMPORTED',
          $18, $19,
          'DIRECT_DOWNLINE_CONTRACT', 'AGENT',
          false, 1,
          NOW(), NOW()
        )
      `, [
        commId,                                                  // $1
        policyId,                                                // $2
        isHouse ? Object.values(AGENTS)[0] : agentId,           // $3
        row.ap,                                                  // $4 estimated_annual_premium
        row.xls_comm > 0 ? row.xls_comm : (comp.agent_commission_amount || null), // $5 paid_commission
        commissionStatus,                                        // $6
        comp.agency_comp_percent || 0,                           // $7
        comp.agency_gross_commission || 0,                       // $8
        comp.agent_commission_percent || 0,                      // $9
        comp.agent_advance_months || 0,                          // $10
        comp.agent_commission_amount || 0,                       // $11
        comp.agency_net_override_spread || 0,                    // $12
        comp.comp_status,                                        // $13
        'UNKNOWN',                                               // $14 agent_payout_class
        ORG_ID,                                                  // $15
        comp.review_reason,                                      // $16
        payoutStatus,                                            // $17
        comp.agency_comp_percent ? comp.agency_comp_percent.toFixed(4) : '0', // $18 snapshot
        comp.agent_commission_percent ? comp.agent_commission_percent.toFixed(4) : '0', // $19 snapshot
      ]);

      // ─── 7. Create sold_import_row for provenance ───
      const rawJson = JSON.stringify({
        xls_row_number: row.xls_row,
        raw_first_name: row.first,
        raw_last_name: row.last,
        raw_phone: row.phone,
        raw_carrier: row.carrier,
        raw_agent: row.agent,
        raw_annual_premium: row.ap,
        raw_commission: row.xls_comm,
        raw_paid_today: row.paid_today,
        raw_post_date: row.post_date,
        raw_agency_pay_date_text: row.pay_date_raw,
        parsed_agency_pay_date: row.pay_date_parsed,
        date_parse_confidence: row.date_confidence,
        raw_notes: row.notes,
        import_action: row.action,
      });

      await client.query(`
        INSERT INTO sold_import_rows (id, batch_id, source_row_number, raw_row_json, row_hash,
                                     validation_status, inferred_status,
                                     parsed_first_name, parsed_last_name, parsed_phone, parsed_ap,
                                     matched_agent_id, matched_carrier_id, target_policy_id)
        VALUES ($1, $2, $3, $4, $5, 'IMPORTED', $6, $7, $8, $9, $10, $11, $12, $13)
      `, [
        crypto.randomUUID(),
        IMPORT_BATCH_ID,
        row.xls_row,
        rawJson,
        crypto.createHash('md5').update(rawJson).digest('hex'),
        row.action,
        row.first,
        row.last,
        phone10,
        row.ap,
        isHouse ? null : agentId,
        carrierId,
        policyId,
      ]);

      results.push({
        xls_row: row.xls_row,
        client: `${row.first} ${row.last}`,
        clientId,
        policyId,
        commId,
        policyNumber,
        carrier: row.carrier,
        agent: row.agent,
        ap: row.ap,
        commission_status: commissionStatus,
        comp_status: comp.comp_status,
        payout_status: payoutStatus,
        agent_commission_amount: comp.agent_commission_amount,
        review_reason: comp.review_reason,
      });

      console.log(`  ✅ Row ${row.xls_row}: ${row.first} ${row.last} → ${row.carrier} / ${row.agent} | status=${commissionStatus} comp=${comp.comp_status} payout=${payoutStatus} comm=$${(comp.agent_commission_amount || 0).toFixed(2)}`);
    }

    // ─── AFTER SNAPSHOT (inside transaction) ───
    console.log('\n=== AFTER SNAPSHOT (inside transaction) ===');
    const after = await getSnapshot(client);
    for (const [k, v] of Object.entries(after)) {
      console.log(`  ${k}: ${typeof v === 'number' && k.includes('amount') ? '$' + v.toFixed(2) : v}`);
    }

    // ─── DELTA VERIFICATION ───
    console.log('\n=== DELTA VERIFICATION ===');
    const checks = [
      { name: 'clients', expected: 29, actual: after.clients - before.clients }, // 31 rows but ANTOINETTE (286+289) and White (62+63) share phones
      { name: 'policies', expected: 31, actual: after.policies - before.policies },
      { name: 'policy_commissions', expected: 31, actual: after.policy_commissions - before.policy_commissions },
      { name: 'payout_batches', expected: 0, actual: after.payout_batches - before.payout_batches },
      { name: 'disbursements', expected: 0, actual: after.disbursements - before.disbursements },
      { name: 'payout_status_PAID', expected: 0, actual: after.payout_status_PAID - before.payout_status_PAID },
    ];

    let allPass = true;
    for (const check of checks) {
      const pass = check.actual === check.expected;
      console.log(`  ${pass ? '✅' : '❌'} ${check.name}: +${check.actual} (expected +${check.expected})`);
      if (!pass) allPass = false;
    }

    // Payroll eligible check
    const eligiblePass = after.eligible_active === 86;
    const eligibleAmtPass = Math.abs(after.eligible_amount - 23369.43) < 1.0;
    console.log(`  ${eligiblePass ? '✅' : '❌'} eligible_active: ${after.eligible_active} (expected 86)`);
    console.log(`  ${eligibleAmtPass ? '✅' : '❌'} eligible_amount: $${after.eligible_amount.toFixed(2)} (expected ~$23,369.43)`);
    if (!eligiblePass) allPass = false;
    if (!eligibleAmtPass) allPass = false;

    // Payroll by agent
    console.log('\n=== PAYROLL ELIGIBLE BY AGENT (after) ===');
    const { rows: agentElig } = await client.query(`
      SELECT u.first_name || ' ' || u.last_name AS agent_name,
             COUNT(*) AS count,
             ROUND(SUM(pc.agent_commission_amount)::numeric, 2) AS amount
      FROM policy_commissions pc
      JOIN users u ON pc.agent_id = u.id
      WHERE pc.comp_status = 'CALCULATED' AND pc.commission_status = 'PAID' AND pc.agent_commission_amount > 0
        AND pc.payout_status NOT IN ('PAID','REVERSED','HELD') AND pc.pay_period_id IS NULL
        AND NOT EXISTS (SELECT 1 FROM producer_statement_lines psl JOIN producer_statements ps ON psl.producer_statement_id = ps.id WHERE psl.policy_commission_id = pc.id AND ps.status NOT IN ('VOIDED'))
        AND (pc.is_test_data IS NULL OR pc.is_test_data = false)
        AND u.status = 'ACTIVE' AND u.is_active = true
      GROUP BY u.first_name, u.last_name ORDER BY u.last_name
    `);
    for (const r of agentElig) {
      console.log(`  ${r.agent_name.padEnd(20)} | ${r.count} rows | $${parseFloat(r.amount).toFixed(2)}`);
    }

    // Safety checks
    console.log('\n=== SAFETY CHECKS ===');
    const { rows: [payoutPaid] } = await client.query("SELECT COUNT(*) FROM policy_commissions WHERE payout_status = 'PAID'");
    console.log(`  ${parseInt(payoutPaid.count) === 0 ? '✅' : '❌'} payout_status=PAID: ${payoutPaid.count} (expected 0)`);
    
    // Check test data: use sold_import_rows to find our batch's policy_commissions
    const { rows: [testData] } = await client.query(`
      SELECT COUNT(*) FROM policy_commissions pc
      JOIN sold_import_rows sir ON sir.target_policy_id = pc.policy_id
      WHERE sir.batch_id = $1 AND pc.is_test_data = true
    `, [IMPORT_BATCH_ID]);
    console.log(`  ${parseInt(testData.count) === 0 ? '✅' : '❌'} test_data in batch: ${testData.count} (expected 0)`);

    const { rows: [soldiRows] } = await client.query(`SELECT COUNT(*) FROM sold_import_rows WHERE batch_id = $1`, [IMPORT_BATCH_ID]);
    console.log(`  ${parseInt(soldiRows.count) === 31 ? '✅' : '❌'} sold_import_rows: ${soldiRows.count} (expected 31)`);

    // Check commission_source via sold_import_rows join
    const { rows: [sourceTags] } = await client.query(`
      SELECT COUNT(*) FROM policy_commissions pc
      JOIN sold_import_rows sir ON sir.target_policy_id = pc.policy_id
      WHERE sir.batch_id = $1 AND pc.commission_source != 'SOLD_SHEET_IMPORTED'
    `, [IMPORT_BATCH_ID]);
    console.log(`  ${parseInt(sourceTags.count) === 0 ? '✅' : '❌'} non-SOLD_SHEET_IMPORTED: ${sourceTags.count} (expected 0)`);

    // Row 61 check
    const row61 = results.find(r => r.xls_row === 61);
    const { rows: [r61db] } = await client.query('SELECT comp_status, commission_status, payout_status, agent_commission_amount, review_reason FROM policy_commissions WHERE id = $1', [row61.commId]);
    console.log(`  ${r61db.comp_status === 'NEEDS_REVIEW' ? '✅' : '❌'} Row 61 comp_status: ${r61db.comp_status} (expected NEEDS_REVIEW)`);
    console.log(`  ${r61db.commission_status === 'PAID' ? '✅' : '❌'} Row 61 commission_status: ${r61db.commission_status} (expected PAID)`);
    console.log(`  ${r61db.review_reason === 'AP_ZERO_XLS_COMMISSION_REQUIRES_REVIEW' ? '✅' : '❌'} Row 61 review_reason: ${r61db.review_reason}`);

    // House rows check
    const houseRows = results.filter(r => r.agent === 'HOUSE');
    for (const hr of houseRows) {
      const { rows: [hdb] } = await client.query('SELECT payout_status, review_reason FROM policy_commissions WHERE id = $1', [hr.commId]);
      console.log(`  ${hdb.payout_status === 'HELD' ? '✅' : '❌'} Row ${hr.xls_row} HOUSE payout_status: ${hdb.payout_status} (expected HELD)`);
    }

    // ─── COMMIT OR ROLLBACK ───
    if (allPass) {
      await client.query('COMMIT');
      console.log('\n✅ TRANSACTION COMMITTED — 31 rows imported successfully');
    } else {
      await client.query('ROLLBACK');
      console.log('\n❌ TRANSACTION ROLLED BACK — verification checks failed');
    }

    console.log('\nBatch ID: ' + IMPORT_BATCH_ID);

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
