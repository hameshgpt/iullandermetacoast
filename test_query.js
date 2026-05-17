const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function run() {
    const { rows: orgs } = await pool.query("SELECT id FROM organizations WHERE name = 'Meta Coast Financial'");
    const orgId = orgs[0].id;
    
    const pcRes = await pool.query(`
        SELECT p.agent_id, p.carrier_id, COALESCE(p.issued_product_variant, 'FINAL_EXPENSE') as product_type, p.effective_date,
               COALESCE(pc.carrier_product_name, p.carrier_product_name) as carrier_product_name
        FROM policy_commissions pc
        JOIN policies p ON pc.policy_id = p.id
        ORDER BY pc.created_at DESC LIMIT 2
    `);
    
    for (const pc of pcRes.rows) {
        console.log("Checking for pc:", pc);
        const effDate = pc.effective_date;
        const agentRuleRes = await pool.query(`
            SELECT payout_percent, payout_role
            FROM organization_user_comp_rules
            WHERE organization_id = $1 AND user_id = $2 AND product_type = $3
            AND carrier_id = $4
            AND carrier_product_name = $6
            AND payout_role IN ('MANAGER', 'AGENT')
            AND daterange(effective_start_date, COALESCE(effective_end_date, 'infinity'), '[)') @> $5::date
            ORDER BY effective_start_date DESC, CASE WHEN payout_role = 'MANAGER' THEN 1 ELSE 2 END ASC
            LIMIT 1
        `, [orgId, pc.agent_id, pc.product_type, pc.carrier_id, effDate, pc.carrier_product_name]);
        console.log("Found:", agentRuleRes.rows);
    }
    process.exit(0);
}
run();
