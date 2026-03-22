import { Pool } from 'pg';
import { fetchAgentPerformanceMetrics, fetchLeadSourceMetrics, fetchRecruiterMetrics } from './lib/repositories/performance.repo';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });

async function runValidation() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL, ssl: { rejectUnauthorized: false } });
    const client = await pool.connect();
    
    try {
        console.log("Starting Transaction for Safe Validation...");
        await client.query('BEGIN');

        // 1. Setup Mock Users
        const agentA = '00000000-0000-0000-0000-0000000000a1'; // Top
        const agentB = '00000000-0000-0000-0000-0000000000a2'; // Mid
        const agentC = '00000000-0000-0000-0000-0000000000a3'; // Zero
        
        const recA = '00000000-0000-0000-0000-0000000000b1'; // Strong
        const recB = '00000000-0000-0000-0000-0000000000b2'; // Weak
        const recC = '00000000-0000-0000-0000-0000000000b3'; // Zero

        await client.query(`
            INSERT INTO users (id, first_name, last_name, email, role, status, password_hash) VALUES 
            ($1, 'Top', 'Producer', 'top@t.co', 'AGENT', 'ACTIVE', 'hashed'),
            ($2, 'Mid', 'Producer', 'mid@t.co', 'AGENT', 'ACTIVE', 'hashed'),
            ($3, 'Zero', 'Producer', 'zero@t.co', 'AGENT', 'ACTIVE', 'hashed'),
            ($4, 'Strong', 'Rec', 'sr@t.co', 'RECRUITER', 'ACTIVE', 'hashed'),
            ($5, 'Weak', 'Rec', 'wr@t.co', 'RECRUITER', 'ACTIVE', 'hashed'),
            ($6, 'Zero', 'Rec', 'zr@t.co', 'RECRUITER', 'ACTIVE', 'hashed')
            ON CONFLICT (id) DO NOTHING;
        `, [agentA, agentB, agentC, recA, recB, recC]);

        // 2. Setup Mock Recruiting Candidates
        await client.query(`
            INSERT INTO recruiting_candidates (id, first_name, last_name, email, email_normalized, phone, phone_normalized, assigned_recruiter_id, status) VALUES
            -- Strong
            (gen_random_uuid(), 'C', '1', 'c1@t.com', 'c1', '1', '1', $1, 'CONVERTED_TO_AGENT'),
            (gen_random_uuid(), 'C', '2', 'c2@t.com', 'c2', '2', '2', $1, 'CONVERTED_TO_AGENT'),
            (gen_random_uuid(), 'C', '3', 'c3@t.com', 'c3', '3', '3', $1, 'HIRED'),
            (gen_random_uuid(), 'C', '4', 'c4@t.com', 'c4', '4', '4', $1, 'CONTACTED'),
            -- Weak
            (gen_random_uuid(), 'C', '5', 'c5@t.com', 'c5', '5', '5', $2, 'HIRED'),
            (gen_random_uuid(), 'C', '6', 'c6@t.com', 'c6', '6', '6', $2, 'CONTACTED'),
            (gen_random_uuid(), 'C', '7', 'c7@t.com', 'c7', '7', '7', $2, 'CONTACTED'),
            (gen_random_uuid(), 'C', '8', 'c8@t.com', 'c8', '8', '8', $2, 'CONTACTED'),
            (gen_random_uuid(), 'C', '9', 'c9@t.com', 'c9', '9', '9', $2, 'NEW'),
            -- Zero
            (gen_random_uuid(), 'C', '10', 'c10@t.com', 'c10', '10', '10', $3, 'NEW'),
            (gen_random_uuid(), 'C', '11', 'c11@t.com', 'c11', '11', '11', $3, 'NEW'),
            (gen_random_uuid(), 'C', '12', 'c12@t.com', 'c12', '12', '12', $3, 'NEW');
        `, [recA, recB, recC]);

        // 3. Setup Applications, Policies, Commissions
        const carrierId = '00000000-0000-0000-0000-0000000000c1';
        const clientId = '00000000-0000-0000-0000-0000000000d1';

        await client.query("INSERT INTO carriers (id, name) VALUES ($1, 'Mock Carrier') ON CONFLICT DO NOTHING;", [carrierId]);
        await client.query("INSERT INTO clients (id, first_name, last_name, email, phone) VALUES ($1, 'Client', 'Base', 'client@t.com', '555') ON CONFLICT DO NOTHING;", [clientId]);

        // 3.5 Setup Lead Sources dynamically
        const lsInternal = '00000000-0000-0000-0000-0000000000e1';
        const lsAffiliate = '00000000-0000-0000-0000-0000000000e2';

        await client.query(`
            INSERT INTO lead_sources (id, name, is_active) VALUES 
            ($1, 'INTERNAL_CS', true),
            ($2, 'AFFILIATE_CS', true)
            ON CONFLICT (name) DO NOTHING;
        `, [lsInternal, lsAffiliate]);

        const apps = [
            // Top (agentA)
            { id: '10000000-0000-0000-0000-000000000001', a: agentA, ls: lsInternal, appStatus: 'APPROVED', polStatus: 'ACTIVE', paid: 500 },
            { id: '10000000-0000-0000-0000-000000000002', a: agentA, ls: lsInternal, appStatus: 'APPROVED', polStatus: 'ACTIVE', paid: 500 },
            { id: '10000000-0000-0000-0000-000000000003', a: agentA, ls: lsAffiliate, appStatus: 'APPROVED', polStatus: 'ACTIVE', paid: 500 },
            { id: '10000000-0000-0000-0000-000000000004', a: agentA, ls: null, appStatus: 'APPROVED', polStatus: 'CANCELLED', paid: 0 },
            { id: '10000000-0000-0000-0000-000000000005', a: agentA, ls: null, appStatus: 'SUBMITTED', polStatus: null, paid: 0 },
            // Mid (agentB)
            { id: '10000000-0000-0000-0000-000000000006', a: agentB, ls: lsAffiliate, appStatus: 'APPROVED', polStatus: 'ACTIVE', paid: 500 },
            { id: '10000000-0000-0000-0000-000000000007', a: agentB, ls: lsInternal, appStatus: 'APPROVED', polStatus: 'ACTIVE', paid: 0 } // pending commission
        ];

        for (const app of apps) {
            await client.query(`
                INSERT INTO applications (id, client_id, agent_id, carrier_id, lead_source_id, annual_premium, status, product_type, payment_timing)
                VALUES ($1, $2, $3, $4, $5, 1000.00, $6, 'TERM', 'PAID_TODAY')
                ON CONFLICT (id) DO NOTHING;
            `, [app.id, clientId, app.a, carrierId, app.ls, app.appStatus]);

            if (app.polStatus) {
                const polId = app.id.replace('1', '2'); // dummy policy id
                const polNum = 'POL-' + polId;
                await client.query(`
                    INSERT INTO policies (id, application_id, client_id, agent_id, carrier_id, policy_number, status, annual_premium, effective_date)
                    VALUES ($1, $2, $3, $4, $5, $7, $6, 1000.00, CURRENT_DATE)
                    ON CONFLICT (id) DO NOTHING;
                `, [polId, app.id, clientId, app.a, carrierId, app.polStatus, polNum]);

                if (app.paid > 0) {
                    await client.query(`
                        INSERT INTO policy_commissions (policy_id, agent_id, paid_commission, commission_status)
                        VALUES ($1, $2, $3, 'PAID')
                    `, [polId, app.a, app.paid]);
                }
            }
        }

        console.log("\\n=== VALIDATING EDGECASES: AGENT SCORES ===");
        const agentMetrics = await fetchAgentPerformanceMetrics(client, {});
        console.log(JSON.stringify(agentMetrics.filter(a => [agentA, agentB, agentC].includes(a.agent_id)), null, 2));

        console.log("\\n=== VALIDATING EDGECASES: LEAD SOURCE ROLLUPS ===");
        const leadMetrics = await fetchLeadSourceMetrics(client, {});
        console.log(JSON.stringify(leadMetrics, null, 2));

        console.log("\\n=== VALIDATING EDGECASES: RECRUITER ROLLUPS ===");
        const recMetrics = await fetchRecruiterMetrics(client, {});
        console.log(JSON.stringify(recMetrics.filter(r => [recA, recB, recC].includes(r.recruiter_id)), null, 2));

    } catch(e) {
        console.error("Test Error:", e);
    } finally {
        console.log("\\nRolling back transaction to preserve production state...");
        await client.query('ROLLBACK');
        client.release();
        await pool.end();
    }
}

runValidation();
