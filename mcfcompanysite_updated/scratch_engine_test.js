const { Pool } = require('pg');
require('dotenv').config({ path: '.env.local' });

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function run() {
    const policyId = '9aa5215a-f3b9-40bc-944d-e1485320f337';
    const client = await pool.connect();
    try {
        const { rows: policyRows } = await client.query(
            "SELECT p.id, p.annual_premium, a.product_type, a.term_years, a.product_variant, p.agent_id, c.encrypted_dob, c.date_of_birth FROM policies p JOIN applications a ON p.application_id = a.id JOIN clients c ON p.client_id = c.id WHERE p.id = $1",
            [policyId]
        );
        const p = policyRows[0];
        
        console.log("Policy Row:", p);
        
        const advanceFraction = 0.75;
        const internalPayoutPercent = 35; // STANDARD
        const agentCommissionAmount = Math.round(Number(p.annual_premium) * advanceFraction * (internalPayoutPercent / 100) * 100) / 100;
        
        console.log("Calculated internal agent amount:", agentCommissionAmount);
    } finally {
        client.release();
    }
    process.exit(0);
}
run();
