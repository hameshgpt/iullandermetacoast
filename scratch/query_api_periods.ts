import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const connectionString = (process.env.DATABASE_URL || process.env.POSTGRES_URL)?.trim().replace(/^"|"$/g, '');
const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false }
});

async function executeAdPerformanceQuery(client: any, period: string, groupBy: string = 'agent') {
  let dateClauseFacts = '';
  let dateClauseApps = '';
  let dateClauseComms = '';
  let dateClauseLedger = '';
  const values: any[] = [];

  if (period === 'today') {
      dateClauseFacts += ` AND attribution_date >= current_date`;
      dateClauseApps += ` AND submission_date >= current_date`;
      dateClauseComms += ` AND pc.created_at >= current_date`;
      dateClauseLedger += ` AND cle.created_at >= current_date`;
  } else if (period === 'week') {
      dateClauseFacts += ` AND attribution_date >= date_trunc('week', current_date)`;
      dateClauseApps += ` AND submission_date >= date_trunc('week', current_date)`;
      dateClauseComms += ` AND pc.created_at >= date_trunc('week', current_date)`;
      dateClauseLedger += ` AND cle.created_at >= date_trunc('week', current_date)`;
  } else if (period === 'month') {
      dateClauseFacts += ` AND attribution_date >= date_trunc('month', current_date)`;
      dateClauseApps += ` AND submission_date >= date_trunc('month', current_date)`;
      dateClauseComms += ` AND pc.created_at >= date_trunc('month', current_date)`;
      dateClauseLedger += ` AND cle.created_at >= date_trunc('month', current_date)`;
  }

  // Setup grouping
  let selectGroupFacts = '';
  let selectGroupApps = '';
  let selectGroupComms = '';
  let selectGroupLedger = '';
  
  if (groupBy === 'campaign') {
      selectGroupFacts = "campaign_id as group_id, campaign_name as group_name";
      selectGroupApps = "COALESCE(l.raw_source_data->>'utm_campaign', 'Organic') as group_id, COALESCE(l.raw_source_data->>'utm_campaign', 'Organic') as group_name";
      selectGroupComms = "COALESCE(l.raw_source_data->>'utm_campaign', 'Organic') as group_id, COALESCE(l.raw_source_data->>'utm_campaign', 'Organic') as group_name";
      selectGroupLedger = "'N/A' as group_id, 'Ledger does not track campaign directly' as group_name";
  } else {
      // default to agent grouping
      selectGroupFacts = "agent_id::text as group_id, agent_id::text as group_name";
      selectGroupApps = "a.agent_id::text as group_id, a.agent_id::text as group_name";
      selectGroupComms = "pc.agent_id::text as group_id, pc.agent_id::text as group_name";
      selectGroupLedger = "cle.payee_user_id::text as group_id, cle.payee_user_id::text as group_name";
  }

  const query = `
      WITH Facts AS (
          SELECT 
              ${selectGroupFacts},
              SUM(spend_attributed) as spend_attributed,
              SUM(calls_attributed) as calls_attributed,
              SUM(qualified_calls_attributed) as qualified_calls_attributed
          FROM agent_paid_media_facts
          WHERE 1=1 AND id NOT IN (SELECT id FROM spend_allocations WHERE allocation_basis = 'UNALLOCATED') ${dateClauseFacts}
          GROUP BY 1, 2
      ),
      Apps AS (
          SELECT 
              ${selectGroupApps},
              COUNT(a.id) FILTER (WHERE a.status IN ('SUBMITTED', 'APPROVED')) as policies_submitted,
              SUM(a.annual_premium) FILTER (WHERE a.status IN ('SUBMITTED', 'APPROVED')) as ap_submitted,
              COUNT(p.id) FILTER (WHERE p.status = 'ACTIVE') as policies_issued,
              SUM(p.annual_premium) FILTER (WHERE p.status = 'ACTIVE') as ap_issued
          FROM applications a
          LEFT JOIN leads l on a.lead_source_id = l.id
          LEFT JOIN policies p on p.application_id = a.id
          WHERE 1=1 ${dateClauseApps}
          GROUP BY 1, 2
      ),
      Comms AS (
          SELECT 
              ${selectGroupComms},
              COUNT(DISTINCT pc.policy_id) as policies_paid,
              SUM(p.annual_premium) as ap_paid,
              SUM(pc.paid_commission) as gross_commission,
              SUM(pc.agency_net_override_spread) as house_spread
          FROM policy_commissions pc
          JOIN policies p ON p.id = pc.policy_id
          JOIN applications a ON a.id = p.application_id
          LEFT JOIN leads l on a.lead_source_id = l.id
          WHERE 1=1 ${dateClauseComms}
          GROUP BY 1, 2
      ),
      Ledger AS (
          SELECT 
              ${selectGroupLedger},
              SUM(cle.amount) FILTER (WHERE cle.entry_type = 'CHARGEBACK_DEBIT') as chargeback_debits,
              SUM(cle.amount) FILTER (WHERE cle.entry_type = 'RECOVERY_CREDIT') as recovery_credits
          FROM commission_ledger_entries cle
          WHERE 1=1 ${dateClauseLedger}
          GROUP BY 1, 2
      ),
      AllGroups AS (
          SELECT group_id, group_name FROM Facts
          UNION
          SELECT group_id, group_name FROM Apps
          UNION
          SELECT group_id, group_name FROM Comms
          UNION
          SELECT group_id, group_name FROM Ledger WHERE group_id != 'N/A'
      )
      SELECT 
          ag.group_id,
          ag.group_name,
          COALESCE(f.spend_attributed, 0) as spend_attributed,
          COALESCE(f.calls_attributed, 0) as calls_attributed,
          COALESCE(f.qualified_calls_attributed, 0) as qualified_calls_attributed,
          COALESCE(a.policies_submitted, 0) as policies_submitted,
          COALESCE(a.ap_submitted, 0) as ap_submitted,
          COALESCE(a.policies_issued, 0) as policies_issued,
          COALESCE(a.ap_issued, 0) as ap_issued,
          COALESCE(c.policies_paid, 0) as policies_paid,
          COALESCE(c.ap_paid, 0) as ap_paid,
          COALESCE(c.gross_commission, 0) as gross_commission,
          COALESCE(c.house_spread, 0) as house_spread,
          COALESCE(l.chargeback_debits, 0) as chargeback_debits,
          COALESCE(l.recovery_credits, 0) as recovery_credits
      FROM AllGroups ag
      LEFT JOIN Facts f ON f.group_id IS NOT DISTINCT FROM ag.group_id
      LEFT JOIN Apps a ON a.group_id IS NOT DISTINCT FROM ag.group_id
      LEFT JOIN Comms c ON c.group_id IS NOT DISTINCT FROM ag.group_id
      LEFT JOIN Ledger l ON l.group_id IS NOT DISTINCT FROM ag.group_id
      ORDER BY spend_attributed DESC, ap_submitted DESC;
  `;

  const { rows } = await client.query(query, values);

  let total_spend = 0;
  let total_calls = 0;
  let total_qualified_calls = 0;
  let total_sold_deals = 0;
  let total_written_premium = 0;
  let total_paid_commission = 0;
  let total_net_margin = 0;

  const dtoRows = rows.map((r: any) => {
      const spend = parseFloat(r.spend_attributed || '0');
      const calls = parseInt(r.calls_attributed || '0', 10);
      const q_calls = parseInt(r.qualified_calls_attributed || '0', 10);
      const sold = parseInt(r.policies_issued || '0', 10);
      const wp = parseFloat(r.ap_issued || '0');
      const paid = parseFloat(r.gross_commission || '0');
      const cb_debit = parseFloat(r.chargeback_debits || '0');
      const cb_credit = parseFloat(r.recovery_credits || '0');
      const netMargin = paid - spend - cb_debit + cb_credit;

      total_spend += spend;
      total_calls += calls;
      total_qualified_calls += q_calls;
      total_sold_deals += sold;
      total_written_premium += wp;
      total_paid_commission += paid;
      total_net_margin += netMargin;

      let first_name = 'Company Spend';
      let last_name = '/ No Agent Yet';
      if (r.group_id && r.group_id !== 'null') {
          first_name = r.group_name;
          last_name = '';
      }

      return {
          agent_id: r.group_id,
          first_name,
          last_name,
          spend_attributed: spend,
          calls_attributed: calls,
          qualified_calls_attributed: q_calls,
          sold_deals_attributed: sold
      };
  });

  // Apply fixed agent view filtering
  let filteredDtoRows = dtoRows;
  if (groupBy === 'agent') {
      filteredDtoRows = dtoRows.filter((row: any) => (row.agent_id !== null && row.agent_id !== 'null' && row.agent_id !== undefined && row.agent_id !== 'Unassigned') || row.spend_attributed > 0);
  }

  // Get unallocated spend totals
  const unmappedRes = await client.query(`
      SELECT COUNT(*)::int as count, COALESCE(SUM(allocated_amount)::float, 0) as total
      FROM spend_allocations
      WHERE allocation_basis = 'UNALLOCATED'
  `);
  
  return {
      rows: filteredDtoRows,
      rawRowsCount: dtoRows.length,
      summary: {
          total_spend,
          total_calls,
          total_qualified_calls,
          total_sold_deals,
          blended_cpa: total_sold_deals > 0 ? total_spend / total_sold_deals : 0,
          total_written_premium,
          total_paid_commission,
          total_net_margin,
          unallocated_spend_count: unmappedRes.rows[0].count,
          unallocated_spend_total: unmappedRes.rows[0].total,
          has_unmapped_spend: unmappedRes.rows[0].count > 0
      }
  };
}

async function run() {
  const client = await pool.connect();
  try {
    const periods = ['today', 'week', 'month', 'all'];
    
    console.log("=== COMPILING ACTUAL API RESPONSES FOR EACH PERIOD ===");
    for (const p of periods) {
      console.log(`\n------------------ PERIOD: ${p.toUpperCase()} ------------------`);
      
      const agentResult = await executeAdPerformanceQuery(client, p, 'agent');
      console.log("AGENT GROUP BY view:");
      console.log(`- summary.total_spend: $${agentResult.summary.total_spend.toFixed(2)}`);
      console.log(`- summary.unallocated_spend_total: $${agentResult.summary.unallocated_spend_total.toFixed(2)}`);
      console.log(`- rows.length (filtered agent rows): ${agentResult.rows.length}`);
      console.log(`- Raw rows returned in query (before agent filtering): ${agentResult.rawRowsCount}`);
      if (agentResult.rows.length > 0) {
        console.log("Rows data sample:", JSON.stringify(agentResult.rows.slice(0, 3), null, 2));
      } else {
        console.log("Rows array is empty []");
      }

      const campaignResult = await executeAdPerformanceQuery(client, p, 'campaign');
      console.log("CAMPAIGN GROUP BY view:");
      console.log(`- summary.total_spend: $${campaignResult.summary.total_spend.toFixed(2)}`);
      console.log(`- rows.length (campaign rows): ${campaignResult.rows.length}`);
      if (campaignResult.rows.length > 0) {
        console.log("Campaign breakdown (first 3):", JSON.stringify(campaignResult.rows.slice(0, 3), null, 2));
      }
    }
  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(console.error);
