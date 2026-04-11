const { Pool } = require('pg');
require('dotenv').config({ path: '.env.local' });

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function run() {
    const policyId = '9aa5215a-f3b9-40bc-944d-e1485320f337';
    const client = await pool.connect();
    
    // Simulate what the DB returned for policy context
    const { rows: commRows } = await client.query('SELECT * FROM policy_commissions WHERE policy_id = $1', [policyId]);
    const stored = commRows[0];
    
    const storedFingerprint = {
        matched_agent_schedule_id: stored.matched_agent_schedule_id ?? null,
        agent_payout_class: stored.agent_payout_class ?? null,
        agent_commission_percent: stored.agent_commission_percent != null ? Number(stored.agent_commission_percent) : null,
        agent_commission_amount: stored.agent_commission_amount != null ? Number(stored.agent_commission_amount) : null,
    };

    // Calculate native simulation using exact Math.round formulation used in engine:
    const { rows: policyRows } = await client.query(
        "SELECT p.id, p.annual_premium, a.product_type, a.term_years, a.product_variant, p.agent_id, c.encrypted_dob, c.date_of_birth FROM policies p JOIN applications a ON p.application_id = a.id JOIN clients c ON p.client_id = c.id WHERE p.id = $1",
        [policyId]
    );
    const p = policyRows[0];
    
    const advanceFraction = 0.75;
    const internalPayoutPercent = 35; // STANDARD
    const recalcAmount = Math.round(Number(p.annual_premium) * advanceFraction * (internalPayoutPercent / 100) * 100) / 100;
        

    const recalculatedFingerprint = {
        matched_agent_schedule_id: 'd23a146a-d31e-4706-9993-6471bae2f830',
        agent_payout_class: 'STANDARD',
        agent_commission_percent: 35,
        agent_commission_amount: recalcAmount
    };

    console.log("=== COMPARING ===");
    console.log(storedFingerprint);
    console.log(recalculatedFingerprint);

    const diff = {};
    for (const key of Object.keys(storedFingerprint)) {
        if (key === 'matched_agent_schedule_id') {
            if (storedFingerprint.agent_payout_class === recalculatedFingerprint.agent_payout_class && 
                storedFingerprint.agent_commission_amount === recalculatedFingerprint.agent_commission_amount &&
                storedFingerprint.agent_payout_class !== 'UNKNOWN') {
                console.log("--> SKIPPED LINEAGE VIA SEMANTIC MATH MATCH <--");
                continue; 
            }
        }
        if (storedFingerprint[key] !== recalculatedFingerprint[key]) {
            diff[key] = { stored: storedFingerprint[key], recalculated: recalculatedFingerprint[key] };
        }
    }
    
    const isDivergent = Object.keys(diff).length > 0;
    
    console.log("\n=== DIFF RESULT ===");
    console.log(JSON.stringify(diff, null, 2));
    
    if (isDivergent) {
      console.log("RESULT: DIVERGENT");
    } else {
      console.log("RESULT: PERFECT MATCH (Lineage Mismatch Ignored)");
    }
    
    process.exit(0);
}
run();
