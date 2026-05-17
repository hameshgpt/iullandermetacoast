import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });
import { Pool } from 'pg';
import { SignJWT } from 'jose';

async function encrypt(payload: any, secret: string) {
    const key = new TextEncoder().encode(secret);
    return await new SignJWT(payload).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('1d').sign(key);
}

async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    
    // Find the latest test users
    const { rows: users } = await pool.query(`SELECT id, email FROM users WHERE email LIKE '%@test.com' ORDER BY created_at DESC LIMIT 4`);
    console.log("Users:", users.map(u => u.email));
    
    const ownerId = users.find(u => u.email.startsWith(u.id))?.id;
    // Actually they are just UUIDs now. Let's find the manager:
    const { rows: memberships } = await pool.query(`SELECT user_id, organization_id FROM organization_memberships WHERE user_id = ANY($1) AND membership_role = 'ORG_MANAGER'`, [users.map(u=>u.id)]);
    const managerId = memberships[0].user_id;
    const orgId = memberships[0].organization_id;

    const { rows: agentMemberships } = await pool.query(`SELECT user_id FROM organization_memberships WHERE user_id = ANY($1) AND membership_role = 'ORG_AGENT' AND organization_id = $2`, [users.map(u=>u.id), orgId]);
    const agentId = agentMemberships[0].user_id;

    const { rows: rules } = await pool.query(`SELECT * FROM organization_user_comp_rules WHERE user_id = $1`, [managerId]);
    console.log("Manager rules:", rules);

    const cRes = await pool.query(`SELECT id FROM carriers WHERE name = 'Mutual of Omaha' LIMIT 1`);
    const carrierId = cRes.rows[0].id;

    const mgrToken = await encrypt({ sub: managerId, role: 'MANAGER', session_version: 1 }, process.env.JWT_SECRET!);

    const res = await fetch(`https://www.metacoastfinancial.com/api/admin/agencies/${orgId}/users/${agentId}/comp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Cookie': `app_session=${mgrToken}` },
        body: JSON.stringify({
            carrier_id: carrierId,
            carrier_product_name: 'Final Expense',
            product_type: 'FINAL_EXPENSE',
            payout_role: 'AGENT',
            contract_assignment_type: 'DIRECT_TO_CARRIER',
            payout_percent: 80,
            effective_start_date: new Date().toISOString()
        })
    });
    console.log(res.status);
    console.log(await res.json());

    await pool.end();
}
run();
