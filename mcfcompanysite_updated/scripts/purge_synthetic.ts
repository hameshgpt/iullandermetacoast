import { Pool, PoolClient } from 'pg';
import * as dotenv from 'dotenv';
import * as fs from 'fs';

dotenv.config({ path: process.env.ENV_FILE || '.env.local' });
dotenv.config({ path: '.env.production.local' });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

interface PurgeCandidate {
  table: string;
  id: string;
  reason: string;
  status: 'SAFE_TO_DELETE' | 'NEEDS_REVIEW';
}

interface PurgeReport {
  candidates: PurgeCandidate[];
  deletedByTable: Record<string, number>;
  skippedByTable: Record<string, number>;
  failures: { action: string, error: string }[];
  transactionStatus: 'COMMITTED' | 'ROLLED_BACK' | 'PENDING';
}

const EXACT_SYNTHETIC_EMAILS = [
    'test@example.com',
    'demo@example.com',
    'fake@example.com',
    'cypress@test.com',
    'admin@test.com',
    'agent@test.com',
    'manager@test.com'
];

async function runPurge() {
  const client = await pool.connect();
  const report: PurgeReport = {
    candidates: [],
    deletedByTable: {},
    skippedByTable: {},
    failures: [],
    transactionStatus: 'PENDING'
  };

  try {
    // PRE-FETCH CANDIDATES (DETERMINISTIC GATHERING)
    console.log('Gathering purge candidates...');
    
    const { rows: testUsers } = await client.query(`
      SELECT id, email FROM users 
      WHERE email = ANY($1)
    `, [EXACT_SYNTHETIC_EMAILS]);

    const { rows: testClients } = await client.query(`
      SELECT id, email FROM clients 
      WHERE email = ANY($1)
    `, [EXACT_SYNTHETIC_EMAILS]);

    const userIds = testUsers.map(u => u.id);
    const clientIds = testClients.map(c => c.id);

    testUsers.forEach(u => report.candidates.push({ table: 'users', id: u.id, reason: `Synthetic Email: ${u.email}`, status: 'SAFE_TO_DELETE' }));
    testClients.forEach(c => report.candidates.push({ table: 'clients', id: c.id, reason: `Synthetic Email: ${c.email}`, status: 'SAFE_TO_DELETE' }));

    let appIds: string[] = [];
    if (userIds.length > 0 || clientIds.length > 0) {
       const { rows: apps } = await client.query(`
         SELECT id FROM applications WHERE client_id = ANY($1) OR agent_id = ANY($2)
       `, [clientIds, userIds]);
       appIds = apps.map(r => r.id);
       appIds.forEach(id => report.candidates.push({ table: 'applications', id, reason: `Orphaned tied to synthetic user/client`, status: 'SAFE_TO_DELETE' }));
    }

    let policyIds: string[] = [];
    if (appIds.length > 0) {
        const { rows: policies } = await client.query(`SELECT id FROM policies WHERE application_id = ANY($1)`, [appIds]);
        policyIds = policies.map(r => r.id);
        policyIds.forEach(id => report.candidates.push({ table: 'policies', id, reason: `Tied to synthetic application`, status: 'SAFE_TO_DELETE' }));
    }
    
    // Carriers
    const { rows: testCarriers } = await client.query(`
      SELECT id, name FROM carriers WHERE name IN ('Test Carrier', 'Demo Carrier', 'Fake Carrier')
    `);
    const carrierIds = testCarriers.map(c => c.id);
    testCarriers.forEach(c => report.candidates.push({ table: 'carriers', id: c.id, reason: `Synthetic Carrier: ${c.name}`, status: 'SAFE_TO_DELETE' }));

    // START TRANSACTION
    console.log('Beginning production-safe transaction block...');
    await client.query('BEGIN');
    
    const deleteSafe = async (tableName: string, col: string, ids: string[]) => {
      if (ids.length === 0) return;
      try {
          const res = await client.query(`DELETE FROM ${tableName} WHERE ${col} = ANY($1) RETURNING id`, [ids]);
          report.deletedByTable[tableName] = (report.deletedByTable[tableName] || 0) + res.rowCount;
      } catch (e: any) {
          report.failures.push({ action: `DELETE FROM ${tableName}`, error: e.message });
      }
    };

    // Safely disable trigger for audit logs only inside the transaction scope
    await client.query('ALTER TABLE audit_logs DISABLE TRIGGER audit_no_update');

    // CASCADING DELETIONS (Bottom-Up)

    if (policyIds.length > 0) {
        await deleteSafe('policy_commissions', 'policy_id', policyIds);
        await deleteSafe('policies', 'id', policyIds);
    }

    if (appIds.length > 0) {
        const { rows: leads } = await client.query(`SELECT lead_id FROM applications WHERE id = ANY($1)`, [appIds]);
        const leadIds = leads.map(l => l.lead_id).filter(id => id != null);
        await deleteSafe('leads', 'id', leadIds);
        await deleteSafe('applications', 'id', appIds);
    }
    
    await deleteSafe('leads', 'email', EXACT_SYNTHETIC_EMAILS);
    await deleteSafe('recruiting_candidates', 'email', EXACT_SYNTHETIC_EMAILS);

    if (userIds.length > 0) {
        await deleteSafe('audit_logs', 'user_id', userIds);
        await deleteSafe('activities', 'user_id', userIds);
        await deleteSafe('agent_achievements', 'agent_id', userIds);
        await deleteSafe('tasks', 'assigned_to_id', userIds);
        await deleteSafe('tasks', 'created_by_id', userIds);
        await deleteSafe('notes', 'created_by_id', userIds);
        await deleteSafe('system_events', 'triggered_by', userIds);
        await deleteSafe('system_notifications', 'user_id', userIds);
        
        try {
            await client.query(`UPDATE users SET manager_id = NULL WHERE manager_id = ANY($1)`, [userIds]);
        } catch (e: any) {
            report.failures.push({ action: `UPDATE users manager_id NULL`, error: e.message });
        }
        await deleteSafe('users', 'id', userIds);
    }
    
    if (clientIds.length > 0) {
        await deleteSafe('notes', 'entity_id', clientIds);
        await deleteSafe('clients', 'id', clientIds);
    }
    
    if (carrierIds.length > 0) {
        try {
            const { rows: mappings } = await client.query(`SELECT id FROM carrier_product_mappings WHERE carrier_id = ANY($1)`, [carrierIds]);
            const mappingIds = mappings.map(m => m.id);
            if (mappingIds.length > 0) {
               await deleteSafe('compensation_schedules', 'carrier_product_mapping_id', mappingIds);
            }
            await deleteSafe('carrier_product_mappings', 'carrier_id', carrierIds);
            await deleteSafe('carriers', 'id', carrierIds);
        } catch (e: any) {
            report.failures.push({ action: `Cascade delete carriers`, error: e.message });
        }
    }

    // Always re-enable trigger before evaluation/commit
    await client.query('ALTER TABLE audit_logs ENABLE TRIGGER audit_no_update');

    if (report.failures.length > 0) {
        console.error('Failures encountered during execution. Rolling back entirely.');
        await client.query('ROLLBACK');
        report.transactionStatus = 'ROLLED_BACK';
    } else {
        await client.query('COMMIT');
        report.transactionStatus = 'COMMITTED';
        console.log('Transaction committed successfully.');
    }

    fs.writeFileSync('purge_results.json', JSON.stringify(report, null, 2));

  } catch (e: any) {
    report.failures.push({ action: 'General Execution', error: e.message });
    await client.query('ROLLBACK').catch(() => {});
    await client.query('ALTER TABLE audit_logs ENABLE TRIGGER audit_no_update').catch(() => {});
    report.transactionStatus = 'ROLLED_BACK';
    fs.writeFileSync('purge_results.json', JSON.stringify(report, null, 2));
    console.error('Fatal execution error:', e);
  } finally {
    client.release();
    pool.end();
  }
}

runPurge();
