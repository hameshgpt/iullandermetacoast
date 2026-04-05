import fs from 'fs';
import { Pool } from 'pg';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const DB = new Pool({ connectionString: process.env.DATABASE_URL });

async function verify() {
    const logs = [];
    logs.push("=== STRICT INFERENCE BINDING VERIFICATION ===");
    
    // Auth Token hack (simulate agent session for API testing)
    const agent = await DB.query(`SELECT * FROM users WHERE email = 'agent@mcf.local'`);
    const admin = await DB.query(`SELECT * FROM users WHERE email = 'admin@mcf.local'`);
    
    // We'll directly call the deals.service to prove inference bypasses local NextAuth cookie issues
    const { createUnifiedDealService, agentLogSoldPolicyService } = await import('../lib/services/deals.service.ts');
    
    const dbClient = await DB.connect();
    
    try {
        await dbClient.query("DELETE FROM policy_commissions WHERE policy_id IN (SELECT id FROM policies WHERE client_id IN (SELECT id FROM clients WHERE first_name LIKE 'API_%'))");
        await dbClient.query("DELETE FROM policies WHERE client_id IN (SELECT id FROM clients WHERE first_name LIKE 'API_%')");
        await dbClient.query("DELETE FROM applications WHERE client_id IN (SELECT id FROM clients WHERE first_name LIKE 'API_%')");
        await dbClient.query("DELETE FROM clients WHERE first_name LIKE 'API_%'");
        
        // 1. PIPELINE INFERENCE (Missing policy_number)
        logs.push("\\n--- PIPELINE INFERENCE VERIFICATION ---");
        const carriers = await dbClient.query('SELECT id FROM carriers LIMIT 1');
        
        // We test agentLogSoldPolicyService as it maps to the exact UI for Client Profiles
        const pipePayload = {
            client_id: "00000000-0000-0000-0000-000000000000", // We will replace this
            application: { carrier_id: carriers.rows[0].id, product_type: "TERM" as "TERM", monthly_premium: 100, payment_timing: "POST_DATED" as "POST_DATED", scheduled_draft_date: "2026-06-01", referred_to_underwriting: false },
            policy: { policy_number: "", effective_date: "" }
        };
        
        // Setup initial client
        const initialClient = await agent.rows[0]; 
        const { insertClient } = await import('../lib/repositories/clients.repo.ts');
        const c1 = await insertClient(dbClient, { first_name: "API_Pipe", last_name: "Test", email: "api1@mcf.local", phone: "1112223333", state: "NY", assigned_agent_id: agent.rows[0].id, encrypted_dob: null });
        pipePayload.client_id = c1.id;
        
        const pipeRes = await agentLogSoldPolicyService(agent.rows[0], pipePayload);
        logs.push(`Client Assigned: ${c1.id}`);
        logs.push(`Application Status inferred: ${pipeRes.application?.status}`);
        logs.push(`Policy Record Bound automatically?: ${!!pipeRes.policy}`);
        
        // 2. SOLD INFERENCE (Presence of policy_number + date)
        logs.push("\\n--- SOLD INFERENCE VERIFICATION ---");
        const c2 = await insertClient(dbClient, { first_name: "API_Sold", last_name: "Test", email: "api2@mcf.local", phone: "2223334444", state: "TX", assigned_agent_id: agent.rows[0].id, encrypted_dob: null });

        const soldPayload = {
            client_id: c2.id,
            application: { carrier_id: carriers.rows[0].id, product_type: "TERM" as "TERM", monthly_premium: 150, payment_timing: "PAID_TODAY" as "PAID_TODAY", referred_to_underwriting: false },
            policy: { policy_number: "VERIFIED-777", effective_date: "2026-05-01" }
        };
        
        const soldRes = await agentLogSoldPolicyService(agent.rows[0], soldPayload);
        logs.push(`Client Assigned: ${c2.id}`);
        logs.push(`Application Status inferred: ${soldRes.application?.status}`);
        logs.push(`Policy Record Bound automatically?: ${!!soldRes.policy}`);
        if(soldRes.policy) {
            logs.push(`Policy Status check: ${soldRes.policy?.status}`);
            const comm = await dbClient.query(`SELECT comp_status FROM policy_commissions WHERE policy_id = $1`, [soldRes.policy?.id]);
            logs.push(`Commission Estimated: ${comm.rows[0].comp_status}`);
        }
        
    } catch(e: any) {
        logs.push(`ERROR OR FAIL: ${e.message}`);
    } finally {
        await dbClient.query("DELETE FROM policy_commissions WHERE policy_id IN (SELECT id FROM policies WHERE client_id IN (SELECT id FROM clients WHERE first_name LIKE 'API_%'))");
        await dbClient.query("DELETE FROM policies WHERE client_id IN (SELECT id FROM clients WHERE first_name LIKE 'API_%')");
        await dbClient.query("DELETE FROM applications WHERE client_id IN (SELECT id FROM clients WHERE first_name LIKE 'API_%')");
        await dbClient.query("DELETE FROM clients WHERE first_name LIKE 'API_%'");
        dbClient.release();
        await DB.end();
    }
    
    fs.writeFileSync('api_proof.log', logs.join('\\n'));
    console.log(logs.join('\\n'));
}

verify();
