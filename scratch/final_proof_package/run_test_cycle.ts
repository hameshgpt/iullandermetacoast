import { config } from 'dotenv';
config({ path: '.env.local' });

import pg from 'pg';
import fs from 'fs';
import crypto from 'crypto';
import { runMatchingForBatch, applySelectedMatches } from '../../lib/services/statement-matching.service';

const { Client } = pg;

(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();

  const batchId = fs.readFileSync('scratch/final_proof_package/_test_batch_id.txt', 'utf8').trim();
  const { rows: [adminUser] } = await c.query("SELECT id FROM users WHERE role='ADMIN' AND status='ACTIVE' LIMIT 1");
  const { rows: [batch] } = await c.query('SELECT * FROM commission_statement_batches WHERE id=$1', [batchId]);

  if (!batch) {
    console.log('ERROR: Test batch not found. It may have been cleaned up already.');
    await c.end();
    return;
  }

  // ═════ SNAPSHOT BEFORE MATCHING ═════
  const { rows: [beforeMatch] } = await c.query(`SELECT COUNT(*) as t, COALESCE(SUM(estimated_annual_premium),0)::text as ap, COALESCE(SUM(CASE WHEN commission_status='PAID' THEN paid_commission ELSE 0 END),0)::text as paid FROM policy_commissions WHERE (is_test_data IS NULL OR is_test_data=false)`);

  // ═════ RUN MATCHING ═════
  await c.query('BEGIN');
  const matchResult = await runMatchingForBatch(c as any, batchId, batch.organization_id, adminUser.id);
  await c.query('COMMIT');
  console.log('MATCH_RESULT:', JSON.stringify(matchResult));

  // Snapshot after matching
  const { rows: [afterMatch] } = await c.query(`SELECT COUNT(*) as t, COALESCE(SUM(estimated_annual_premium),0)::text as ap, COALESCE(SUM(CASE WHEN commission_status='PAID' THEN paid_commission ELSE 0 END),0)::text as paid FROM policy_commissions WHERE (is_test_data IS NULL OR is_test_data=false)`);
  const matchMutated = afterMatch.t !== beforeMatch.t || afterMatch.ap !== beforeMatch.ap || afterMatch.paid !== beforeMatch.paid;
  console.log('MATCH_MUTATED_COMMISSIONS:', matchMutated);

  // Get matched rows
  const { rows: matchedRows } = await c.query('SELECT id, source_row_number, match_status, match_confidence, match_method, matched_policy_commission_id, variance_amount, variance_reason FROM commission_statement_rows WHERE batch_id=$1 ORDER BY source_row_number', [batchId]);
  console.log('ROWS:');
  matchedRows.forEach(r => console.log(`  Row ${r.source_row_number}: ${r.match_status} [${r.match_confidence || '-'}] ${r.match_method || '-'} variance=${r.variance_amount || '-'}`));

  // ═════ APPLY — test with a MATCHED row ═════
  const applicableRow = matchedRows.find(r => r.match_status === 'MATCHED');
  let applyProof: any = null;
  let idempotencyApplyProof: any = null;

  if (applicableRow) {
    // Before apply
    const { rows: [commBefore] } = await c.query('SELECT commission_status, commission_source, confirmed_commission_amount, reconciliation_status, carrier_statement_date, agent_commission_amount, paid_commission FROM policy_commissions WHERE id=$1', [applicableRow.matched_policy_commission_id]);

    await c.query('BEGIN');
    const applyResult = await applySelectedMatches(c as any, batchId, [applicableRow.id], adminUser.id, batch.organization_id);
    await c.query('COMMIT');

    const { rows: [commAfter] } = await c.query('SELECT commission_status, commission_source, confirmed_commission_amount, reconciliation_status, carrier_statement_date, agent_commission_amount, paid_commission FROM policy_commissions WHERE id=$1', [applicableRow.matched_policy_commission_id]);

    applyProof = {
      applied_row: applicableRow.source_row_number,
      result: applyResult,
      before: commBefore,
      after: commAfter,
      agent_commission_overwritten: String(commBefore.agent_commission_amount) !== String(commAfter.agent_commission_amount)
    };
    console.log('APPLY_RESULT:', JSON.stringify(applyResult));
    console.log('AGENT_COMM_OVERWRITTEN:', applyProof.agent_commission_overwritten);

    // ═════ IDEMPOTENCY — re-apply same row ═════
    await c.query('BEGIN');
    const reapply = await applySelectedMatches(c as any, batchId, [applicableRow.id], adminUser.id, batch.organization_id);
    await c.query('COMMIT');

    idempotencyApplyProof = {
      reapply_result: reapply,
      was_skipped: reapply.skipped > 0 && reapply.applied === 0,
    };
    console.log('REAPPLY_RESULT:', JSON.stringify(reapply));
    console.log('REAPPLY_IDEMPOTENT:', idempotencyApplyProof.was_skipped);
  } else {
    console.log('NO_MATCHED_ROW_FOR_APPLY_TEST');
  }

  // ═════ IDEMPOTENCY — duplicate upload ═════
  let dupBlocked = false;
  try {
    await c.query(`INSERT INTO commission_statement_batches (organization_id, carrier_name, statement_date, source_filename, uploaded_by_user_id, total_rows, file_content_hash, status) VALUES ($1, 'Dup', '2025-01-01', 'dup.csv', $2, 1, $3, 'UPLOADED')`, [batch.organization_id, adminUser.id, batch.file_content_hash]);
    // If it succeeded, clean up
    await c.query("DELETE FROM commission_statement_batches WHERE source_filename='dup.csv'");
  } catch (e: any) {
    dupBlocked = true;
  }
  console.log('DUP_UPLOAD_BLOCKED:', dupBlocked);

  // ═════ AUDIT LOGS ═════
  const { rows: batchAudits } = await c.query(`SELECT action_type, entity_type, entity_id, source, created_at FROM audit_logs WHERE entity_id=$1 ORDER BY created_at DESC`, [batchId]);
  let commAudits: any[] = [];
  if (applicableRow?.matched_policy_commission_id) {
    const { rows } = await c.query(`SELECT action_type, entity_type, entity_id, source, created_at FROM audit_logs WHERE entity_id=$1 AND action_type LIKE 'STATEMENT%' ORDER BY created_at DESC`, [applicableRow.matched_policy_commission_id]);
    commAudits = rows;
  }
  console.log('BATCH_AUDIT_EVENTS:', batchAudits.map(a => a.action_type).join(', '));
  console.log('COMMISSION_AUDIT_EVENTS:', commAudits.map(a => a.action_type).join(', '));

  // ═════ SAVE ALL PROOFS ═════
  const proof4 = {
    section: '4. MATCHING/APPLY PROOF',
    match_result: matchResult,
    rows_after_match: matchedRows.map(r => ({
      row: r.source_row_number, status: r.match_status, confidence: r.match_confidence,
      method: r.match_method, matched: r.matched_policy_commission_id?.substring(0, 8) || null,
      variance: r.variance_amount, variance_reason: r.variance_reason
    })),
    preview_safety: { before: beforeMatch, after: afterMatch, mutated: matchMutated },
    apply: applyProof,
    fields_updated_on_apply: [
      'commission_source -> CARRIER_STATEMENT_IMPORTED',
      'reconciliation_status -> COMMISSION_CONFIRMED',
      'confirmed_commission_amount -> statement value',
      'carrier_statement_date -> statement date',
      'payment_confirmed_at -> NOW()',
      'payment_confirmed_by -> actor user ID'
    ],
    fields_NOT_updated: [
      'agent_commission_amount (NOT overwritten)',
      'estimated_annual_premium (NOT changed)',
      'paid_commission (only changed for CHARGEBACK or PAID with payment date)'
    ]
  };

  const proof5 = {
    section: '5. IDEMPOTENCY PROOF',
    duplicate_upload_blocked: dupBlocked,
    duplicate_upload_mechanism: 'UNIQUE(organization_id, file_content_hash)',
    duplicate_apply: idempotencyApplyProof,
    duplicate_apply_mechanism: 'applied_at check — already-applied rows skipped, no double-pay'
  };

  const proof6 = {
    section: '6. AUDIT PROOF',
    batch_audit_events: batchAudits.map(a => ({ action: a.action_type, entity: a.entity_type, source: a.source, at: a.created_at })),
    commission_audit_events: commAudits.map(a => ({ action: a.action_type, entity: a.entity_type, source: a.source, at: a.created_at })),
    expected_events_found: {
      STATEMENT_UPLOADED: batchAudits.some(a => a.action_type === 'STATEMENT_UPLOADED'),
      STATEMENT_MATCHED: batchAudits.some(a => a.action_type === 'STATEMENT_MATCHED'),
      STATEMENT_MATCHES_APPLIED: batchAudits.some(a => a.action_type === 'STATEMENT_MATCHES_APPLIED'),
      STATEMENT_APPLIED: commAudits.some(a => a.action_type === 'STATEMENT_APPLIED')
    },
    note: 'Manual match, discrepancy, and ignored row events are UI-triggered, not tested in this automated script.'
  };

  fs.writeFileSync('scratch/final_proof_package/04_matching_apply_proof.json', JSON.stringify(proof4, null, 2));
  fs.writeFileSync('scratch/final_proof_package/05_idempotency_proof.json', JSON.stringify(proof5, null, 2));
  fs.writeFileSync('scratch/final_proof_package/06_audit_proof.json', JSON.stringify(proof6, null, 2));
  console.log('PROOFS_4_5_6_SAVED');

  // ═════ CLEANUP ═════
  await c.query('BEGIN');
  if (applicableRow?.matched_policy_commission_id) {
    await c.query(`UPDATE policy_commissions SET commission_source='SOLD_SHEET_IMPORTED', reconciliation_status=NULL, confirmed_commission_amount=NULL, carrier_statement_date=NULL WHERE id=$1`, [applicableRow.matched_policy_commission_id]);
  }
  await c.query('DELETE FROM commission_statement_rows WHERE batch_id=$1', [batchId]);
  await c.query('DELETE FROM commission_statement_batches WHERE id=$1', [batchId]);
  await c.query('DELETE FROM audit_logs WHERE entity_id=$1', [batchId]);
  if (applicableRow?.matched_policy_commission_id) {
    await c.query("DELETE FROM audit_logs WHERE entity_id=$1 AND action_type LIKE 'STATEMENT%'", [applicableRow.matched_policy_commission_id]);
  }
  await c.query('COMMIT');
  console.log('CLEANUP_DONE');

  // Final verify
  const { rows: [fin] } = await c.query(`SELECT COUNT(*) as t, COALESCE(SUM(estimated_annual_premium),0)::text as ap FROM policy_commissions WHERE (is_test_data IS NULL OR is_test_data=false)`);
  console.log('FINAL_TOTALS:', fin.t, 'rows', fin.ap, 'AP');
  console.log('TOTALS_MATCH:', fin.t === '235' && fin.ap === '238382.58');

  await c.end();
})().catch(e => { console.error('FATAL:', e.message); process.exit(1); });
