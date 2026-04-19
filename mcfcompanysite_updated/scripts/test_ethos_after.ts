import { Pool } from 'pg';
import { calculateCompensation } from '../lib/services/compensation.engine';
import { updateCommissionCompensation } from '../lib/repositories/commissions.repo';
import * as dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

async function run() {
    const DB_URL = process.env.DATABASE_URL || '';
    const pool = new Pool({ connectionString: DB_URL, ssl: DB_URL.includes('neon') ? { rejectUnauthorized: false } : false });
    const client = await pool.connect();
    try {
        const policyId = '9aa5215a-f3b9-40bc-944d-e1485320f337'; // the Ethos policy I found
        const commId = '8deafc4e-cbd6-4b41-82ec-aff636087051';
        
        // Fetch inputs
        const { rows: pRows } = await client.query(`
            SELECT p.annual_premium, a.product_type, a.product_variant, a.carrier_id, a.term_years, p.agent_id, c.date_of_birth
            FROM policies p
            JOIN applications a ON p.application_id = a.id
            JOIN clients c ON p.client_id = c.id
            WHERE p.id = $1
        `, [policyId]);

        const p = pRows[0];

        // Fetch Agent contract level
        const { rows: uRows } = await client.query(`SELECT contract_level FROM users WHERE id = $1`, [p.agent_id]);
        const agentLvl = Number(uRows[0].contract_level);

        const dob = new Date(p.date_of_birth);
        const today = new Date();
        let age = today.getFullYear() - dob.getFullYear();
        if (today.getMonth() < dob.getMonth() || (today.getMonth() === dob.getMonth() && today.getDate() < dob.getDate())) age--;

        const input = {
            carrier_id: p.carrier_id,
            product_type: p.product_type,
            annual_premium: Number(p.annual_premium),
            agent_contract_level: agentLvl,
            client_age: age,
            term_years: p.term_years,
            product_variant: p.product_variant,
            business_date: null
        };

        const result = await calculateCompensation(client, input);

        // Update real DB
        const updatedRow = await updateCommissionCompensation(client, commId, {
            estimated_annual_premium: input.annual_premium,
            ...result
        });

        console.log("AFTER ROW PERSISTED:");
        console.log(JSON.stringify(updatedRow, null, 2));

    } finally {
        client.release();
        pool.end();
    }
}

run().catch(console.error);
