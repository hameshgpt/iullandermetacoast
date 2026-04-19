import { Pool } from 'pg';
import { calculateCompensation, reconcileCompensationAgainstSchedule, resolvePayoutClass } from '../lib/services/compensation.engine';
import { updateCommissionCompensation } from '../lib/repositories/commissions.repo';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function run() {
    const DB_URL = process.env.DATABASE_URL || '';
    const pool = new Pool({ connectionString: DB_URL, ssl: DB_URL.includes('neon') ? { rejectUnauthorized: false } : false });
    const client = await pool.connect();
    try {
        console.log("=== 1. Payout Class Resolution Logic ===");
        console.log("TERM, null ->", resolvePayoutClass('TERM', null));
        console.log("IUL, null ->", resolvePayoutClass('IUL', null));
        console.log("WHOLE_LIFE, STANDARD ->", resolvePayoutClass('WHOLE_LIFE', 'STANDARD'));
        console.log("FINAL_EXPENSE, GRADED ->", resolvePayoutClass('FINAL_EXPENSE', 'GRADED'));
        console.log("FINAL_EXPENSE, GUARANTEED_ISSUE ->", resolvePayoutClass('FINAL_EXPENSE', 'GUARANTEED_ISSUE'));
        console.log("FINAL_EXPENSE, null ->", resolvePayoutClass('FINAL_EXPENSE', null));

        console.log("\n=== 2. Math Proof Examples ($805.20 Premium, 145% Top Row) ===");
        const premium = 805.20;
        const agencyCompPercent = 145;
        const agencyGross = Math.round(premium * (agencyCompPercent / 100) * 100) / 100;
        
        console.log("STANDARD:");
        const stdAgent = Math.round(premium * 0.75 * 0.35 * 100) / 100;
        console.log(`Gross Base: $${agencyGross} | Agent Amount: $${stdAgent} | Spread: $${Math.round((agencyGross - stdAgent)*100)/100}`);

        console.log("GRADED:");
        const gradAgent = Math.round(premium * 0.75 * 0.25 * 100) / 100;
        console.log(`Gross Base: $${agencyGross} | Agent Amount: $${gradAgent} | Spread: $${Math.round((agencyGross - gradAgent)*100)/100}`);

        console.log("GI:");
        const giAgent = Math.round(premium * 0.75 * 0.20 * 100) / 100;
        console.log(`Gross Base: $${agencyGross} | Agent Amount: $${giAgent} | Spread: $${Math.round((agencyGross - giAgent)*100)/100}`);

        console.log("\n=== 3. Real Persisted Record Execution (Engine Validation) ===");
        const policyId = '9aa5215a-f3b9-40bc-944d-e1485320f337';
        const commId = '8deafc4e-cbd6-4b41-82ec-aff636087051';

        const { rows: pRows } = await client.query(`SELECT p.annual_premium, a.product_type, a.product_variant, a.carrier_id, a.term_years, p.agent_id, c.date_of_birth FROM policies p JOIN applications a ON p.application_id = a.id JOIN clients c ON p.client_id = c.id WHERE p.id = $1`, [policyId]);
        const p = pRows[0];
        
        const baseInput = {
            carrier_id: p.carrier_id,
            product_type: p.product_type,
            annual_premium: Number(p.annual_premium),
            agent_contract_level: 100, 
            client_age: 50,
            term_years: p.term_years,
            product_variant: p.product_variant,
            business_date: null
        };

        const result = await calculateCompensation(client, baseInput);
        
        const newRecord = await updateCommissionCompensation(client, commId, {
            estimated_annual_premium: baseInput.annual_premium,
            ...result 
        });
        console.log("After Value:", newRecord);

        console.log("\n=== 4. Reconciliation Math ===");
        const reconResult = await reconcileCompensationAgainstSchedule(client, policyId);
        console.log("Reconciliation Result:", reconResult);

    } finally {
        client.release();
        pool.end();
    }
}

run().catch(console.error);
