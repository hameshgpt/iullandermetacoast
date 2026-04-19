import { Pool } from 'pg';
import { calculateCompensation } from '../lib/services/compensation.engine';
import { updateCommissionCompensation } from '../lib/repositories/commissions.repo';
import * as dotenv from 'dotenv';
import * as fs from 'fs';

dotenv.config({ path: process.env.ENV_FILE || '.env.local' });
dotenv.config({ path: '.env.production.local' });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function runRecalcAudit() {
  const client = await pool.connect();
  try {
    const { rows: policies } = await client.query(`
      SELECT 
        pc.id as commission_id,
        pc.policy_id,
        p.application_id,
        a.carrier_id,
        a.product_type,
        p.annual_premium as premium,
        a.agent_id,
        EXTRACT(YEAR FROM age(CURRENT_DATE, COALESCE(c.date_of_birth::date, CURRENT_DATE - INTERVAL '35 years'))) as client_age,
        a.status as app_status,
        pc.agent_commission_percent as old_percent,
        pc.comp_status as old_status,
        pc.agent_commission_amount as old_amount,
        pc.calculation_version
      FROM policy_commissions pc
      JOIN policies p ON pc.policy_id = p.id
      JOIN applications a ON p.application_id = a.id
      JOIN clients c ON a.client_id = c.id
      WHERE COALESCE(pc.calculation_version, 1) < 2
    `);

    const { rows: agentLevels } = await client.query(`
      SELECT id as user_id, COALESCE(contract_level, 100) as contract_level FROM users
    `);
    const agentLevelMap: Record<string, number> = {};
    for (const al of agentLevels) {
      agentLevelMap[al.user_id] = parseInt(al.contract_level, 10);
    }
    
    let scanned = 0;
    let safeToRecalculate = [];
    let indeterminate = [];
    let needsManualReview = [];
    
    for (const row of policies) {
      scanned++;
      const agentLevel = agentLevelMap[row.agent_id];
      if (!agentLevel) {
        indeterminate.push({ id: row.commission_id, reason: 'Missing active agent contract' });
        continue;
      }
      
      const calcParams = {
        carrier_id: row.carrier_id,
        product_type: row.product_type as any,
        annual_premium: parseFloat(row.premium),
        agent_contract_level: agentLevel,
        client_age: row.client_age,
        term_years: null,
        product_variant: null,
        business_date: new Date()
      };
      
      try {
        const result = await calculateCompensation(client, calcParams);
        
        if (result.comp_status === 'NEEDS_REVIEW') {
          needsManualReview.push({ 
            id: row.commission_id, 
            reason: result.review_reason || 'Engine returned NEEDS_REVIEW',
            old_amount: row.old_amount
          });
        } else {
          safeToRecalculate.push({
            id: row.commission_id,
            policy_id: row.policy_id,
            calcParams,
            result,
            old: { amount: parseFloat(row.old_amount), status: row.old_status },
            is_match: parseFloat(result.agent_commission_amount.toFixed(2)) === parseFloat(parseFloat(row.old_amount).toFixed(2))
          });
        }
      } catch (e) {
         indeterminate.push({ id: row.commission_id, reason: 'Engine threw error: ' + (e as Error).message });
      }
    }
    
    // Now apply changes to SAFE matches
    let matches = 0;
    for (const safe of safeToRecalculate) {
        if (safe.is_match) {
            matches++;
        }
        await updateCommissionCompensation(client, safe.id, {
            estimated_annual_premium: safe.calcParams.annual_premium,
            ...safe.result
        });
    }

    fs.writeFileSync('recalc_candidates.json', JSON.stringify({ 
      scanned, 
      safeToRecalculate, 
      matches,
      indeterminate, 
      needsManualReview 
    }, null, 2));
    
    console.log(`Scanned: ${scanned}`);
    console.log(`Safe: ${safeToRecalculate.length} (Recalculated & persisted)`);
    console.log(`Match: ${matches}`);
    console.log(`Indeterminate: ${indeterminate.length}`);
    console.log(`Manual Review: ${needsManualReview.length}`);

  } finally {
    client.release();
    pool.end();
  }
}

runRecalcAudit();
