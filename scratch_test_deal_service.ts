import { createUnifiedDealService, agentLogSoldPolicyService } from './lib/services/deals.service';
import { pool } from './lib/db/pool';

async function run() {
    const user = { id: 'ac1ff0b1-c483-4a11-b1e1-111111111111', role: 'MANAGER', is_active: true };

    // Find Kaleb
    const { rows: u } = await pool.query(`SELECT id FROM users WHERE email = 'kalebferguson02@gmail.com'`);
    if (u.length) user.id = u[0].id;

    // Find a real carrier
    const { rows: c } = await pool.query(`SELECT id, name FROM carriers LIMIT 1`);
    
    // Test the payload
    const payload = {
        client: {
            first_name: "Test",
            last_name: "Kaleb",
            phone: "9998887777",
            state: "CA",
            source: "WEBSITE"
        },
        application: {
            carrier_id: c[0].id,
            product_type: "TERM",
            monthly_premium: 100,
            payment_timing: "PAID_TODAY",
            existing_carrier_name: "Test Carrier",
            product_variant: "STANDARD"
        },
        policy: {
            policy_number: "TEST-123",
            effective_date: "2026-05-01"
        }
    };

    console.log("Submitting payload...", JSON.stringify(payload, null, 2));
    try {
        const result = await createUnifiedDealService(user as any, payload as any);
        console.log("Success:", result);
    } catch (e: any) {
        console.error("Error:", e.message, e);
    } finally {
        await pool.end();
    }
}

run();
