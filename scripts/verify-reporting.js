const { Pool } = require('pg');

if (!process.env.DATABASE_URL) { console.error('DATABASE_URL env var required'); process.exit(1); }

const DATABASE_URL = process.env.DATABASE_URL;
const pool = new Pool({ connectionString: DATABASE_URL, ssl: { rejectUnauthorized: false } });

async function checkReporting() {
    const client = await pool.connect();
    try {
        console.log('--- REPORTING LAYER VERIFICATION ---');
        
        const { rows: sumRows } = await client.query(`
            SELECT 
                SUM(estimated_annual_premium) as total_premium,
                SUM(agent_commission_amount) as total_agent_payout,
                SUM(agency_gross_commission) as total_gross,
                SUM(agency_gross_commission - agent_commission_amount) as total_calculated_spread,
                SUM(agency_net_override_spread) as total_stored_spread
            FROM policy_commissions
            WHERE comp_status = 'CALCULATED'; 
        `);

        console.log('Sums (Calculated Deals):', sumRows[0]);
        console.assert(Number(sumRows[0].total_calculated_spread).toFixed(2) === Number(sumRows[0].total_stored_spread).toFixed(2), "Spread Mismatch detected!");

        const { rows: anomalies } = await client.query(`
            SELECT 
                COUNT(*) FILTER (WHERE comp_status = 'NEEDS_REVIEW') as needs_review_count,
                COUNT(*) FILTER (WHERE comp_status = 'OVERRIDDEN') as overridden_count,
                COUNT(*) FILTER (WHERE matched_schedule_id IS NULL AND comp_status != 'NEEDS_REVIEW') as null_schedule_but_not_flagged,
                COUNT(*) FILTER (WHERE agency_gross_commission < agent_commission_amount) as negative_spread_count
            FROM policy_commissions
        `);

        console.log('Anomalies:', anomalies[0]);
        
    } finally {
        client.release();
        pool.end();
    }
}
checkReporting().catch(console.error);
