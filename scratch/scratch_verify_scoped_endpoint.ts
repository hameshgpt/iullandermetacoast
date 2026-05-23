import { config } from 'dotenv';
config({ path: '.env.local' });
import { Pool } from 'pg';

const connectionString = (process.env.DATABASE_URL || process.env.POSTGRES_URL)?.trim().replace(/^"|"$/g, '');
const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false }
});

const orgId = '11111111-1111-1111-1111-111111111111'; // Admin's Org

async function run() {
  const client = await pool.connect();
  try {
    console.log("=== MOCKED API RESPONSE SCOPED TO ADMIN ORG ===");
    
    const groupBy = 'agent';
    const selectGroupFacts = "agent_id::text as group_id, agent_id::text as group_name";
    const selectGroupApps = "a.agent_id::text as group_id, a.agent_id::text as group_name";
    const selectGroupComms = "pc.agent_id::text as group_id, pc.agent_id::text as group_name";
    const selectGroupLedger = "cle.payee_user_id::text as group_id, cle.payee_user_id::text as group_name";

    // Scope to admin org!
    const query = `
        WITH Facts AS (
            SELECT 
                ${selectGroupFacts},
                SUM(spend_attributed) as spend_attributed,
                SUM(calls_attributed) as calls_attributed,
                SUM(qualified_calls_attributed) as qualified_calls_attributed
            FROM agent_paid_media_facts
            WHERE organization_id = $1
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
            WHERE a.organization_id = $1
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
            WHERE pc.organization_id = $1
            GROUP BY 1, 2
        ),
        Ledger AS (
            SELECT 
                ${selectGroupLedger},
                SUM(cle.amount) FILTER (WHERE cle.entry_type = 'CHARGEBACK_DEBIT') as chargeback_debits,
                SUM(cle.amount) FILTER (WHERE cle.entry_type = 'RECOVERY_CREDIT') as recovery_credits
            FROM commission_ledger_entries cle
            WHERE cle.organization_id = $1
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
        LEFT JOIN Facts f ON f.group_id = ag.group_id
        LEFT JOIN Apps a ON a.group_id = ag.group_id
        LEFT JOIN Comms c ON c.group_id = ag.group_id
        LEFT JOIN Ledger l ON l.group_id = ag.group_id
        ORDER BY spend_attributed DESC, ap_submitted DESC;
    `;

    const { rows } = await client.query(query, [orgId]);
    console.log(`Query returned ${rows.length} total group rows.`);

    // Enhance user name if agent
    const userIds = rows.map(r => r.group_id).filter(id => id !== 'Unassigned' && id !== 'Company' && id !== null && id !== undefined);
    let userMap = new Map<string, { first: string, last: string }>();
    if (groupBy === 'agent' && userIds.length > 0) {
      const { rows: users } = await client.query('SELECT id, first_name, last_name FROM users WHERE id = ANY($1)', [userIds]);
      userMap = new Map(users.map(u => [u.id, { first: u.first_name, last: u.last_name }]));
    }

    const dtoRows = rows.map(r => {
      const spend = parseFloat(r.spend_attributed || '0');
      const sold = parseInt(r.policies_issued || '0', 10);
      const paid = parseFloat(r.gross_commission || '0');
      const spread = parseFloat(r.house_spread || '0');
      const cb_debit = parseFloat(r.chargeback_debits || '0');
      const cb_credit = parseFloat(r.recovery_credits || '0');
      const netMargin = (paid + spread) - spend - cb_debit + cb_credit;

      let first_name = 'Unallocated';
      let last_name = 'Spend';

      if (r.group_id === '2808be69-6db1-45b2-b720-cc8dbbab2c70') {
        first_name = 'House';
        last_name = 'Account';
      } else if (r.group_id === 'Company') {
        first_name = 'Meta Coast';
        last_name = 'Financial';
      } else if (r.group_id && userMap.has(r.group_id)) {
        const u = userMap.get(r.group_id)!;
        first_name = u.first;
        last_name = u.last;
      }

      return {
        agent_id: r.group_id,
        first_name,
        last_name,
        spend_attributed: spend,
        policies_issued: sold,
        net_margin: netMargin
      };
    });

    const filtered = dtoRows.filter(row => row.agent_id !== null && row.agent_id !== undefined && row.agent_id !== 'Unassigned');
    console.log("SCOPED AGENT ROWS:");
    console.log(JSON.stringify(filtered, null, 2));

  } catch (error) {
    console.error(error);
  } finally {
    client.release();
    await pool.end();
  }
}

run();
