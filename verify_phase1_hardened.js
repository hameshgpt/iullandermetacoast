require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function verify() {
    const client = await pool.connect();
    try {
        console.log("=== Hardened Phase 1 Verification ===");

        // 1. Target tables organization_id null count
        const tables = ['leads', 'clients', 'applications', 'policies', 'policy_commissions', 'agent_paid_media_facts', 'agent_paid_media_intelligence'];
        for (const table of tables) {
            const res = await client.query(`SELECT COUNT(*) as cnt FROM ${table} WHERE organization_id IS NULL`);
            console.log(`- ${table} NULL organization_id count: ${res.rows[0].cnt}`);
            if (parseInt(res.rows[0].cnt) > 0) throw new Error(`${table} has nulls`);
        }

        // 2. users.organization_id vs active primary membership mismatch count
        let res = await client.query(`
            SELECT COUNT(*) as cnt 
            FROM users u
            JOIN organization_memberships m ON m.user_id = u.id AND m.is_primary = true AND m.is_active = true
            WHERE u.organization_id IS DISTINCT FROM m.organization_id
        `);
        console.log(`users.organization_id vs membership org_id mismatches: ${res.rows[0].cnt}`);

        // 3. Duplicate active primary memberships
        res = await client.query(`
            SELECT user_id, COUNT(*) as cnt 
            FROM organization_memberships 
            WHERE is_primary = true AND is_active = true 
            GROUP BY user_id HAVING COUNT(*) > 1
        `);
        console.log(`Duplicate active primary memberships: ${res.rows.length}`);

        // 4. Memberships with reports_to_user_id outside the same org
        res = await client.query(`
            SELECT m.id 
            FROM organization_memberships m
            JOIN organization_memberships rm ON m.reports_to_user_id = rm.user_id AND rm.is_primary = true AND rm.is_active = true
            WHERE m.reports_to_user_id IS NOT NULL AND m.organization_id != rm.organization_id
        `);
        console.log(`Memberships with reports_to_user_id outside same org: ${res.rows.length}`);

        console.log("\n=== Insert Simulation Tests ===");
        
        // 5. Prove hard-fail works when app.organization_id is missing
        try {
            await client.query('BEGIN');
            // Try inserting a lead without app.organization_id
            await client.query(`INSERT INTO leads (first_name, last_name) VALUES ('Test', 'HardFail')`);
            console.error("FAIL: Insert succeeded but it should have hard-failed due to missing context.");
            await client.query('ROLLBACK');
        } catch (e) {
            console.log(`SUCCESS: Hard-fail caught missing context: ${e.message}`);
            await client.query('ROLLBACK');
        }

        // 6. Prove relational fallback works for policies
        try {
            await client.query('BEGIN');
            // Create dummy client, app, and policy
            const orgRes = await client.query(`SELECT id FROM organizations LIMIT 1`);
            const orgId = orgRes.rows[0].id;

            const clientRes = await client.query(`INSERT INTO clients (first_name, last_name, organization_id) VALUES ('Dummy', 'Client', $1) RETURNING id`, [orgId]);
            const clientId = clientRes.rows[0].id;
            
            const userRes = await client.query(`SELECT id FROM users LIMIT 1`);
            const agentId = userRes.rows[0].id;

            const carrierRes = await client.query(`SELECT id FROM carriers LIMIT 1`);
            const carrierId = carrierRes.rows[0].id;

            const appRes = await client.query(`
                INSERT INTO applications (client_id, agent_id, carrier_id, product_type, annual_premium, payment_timing, organization_id) 
                VALUES ($1, $2, $3, 'TERM', 1000, 'PAID_TODAY', $4) RETURNING id
            `, [clientId, agentId, carrierId, orgId]);
            const appId = appRes.rows[0].id;

            // Notice we do NOT pass organization_id, and do NOT set app.organization_id session var
            const polRes = await client.query(`
                INSERT INTO policies (application_id, client_id, agent_id, carrier_id, policy_number, effective_date, annual_premium)
                VALUES ($1, $2, $3, $4, 'TEST1234', CURRENT_DATE, 1000) RETURNING organization_id
            `, [appId, clientId, agentId, carrierId]);
            
            if (polRes.rows[0].organization_id === orgId) {
                console.log(`SUCCESS: Policy successfully inferred organization_id from application (${orgId})`);
            } else {
                console.error("FAIL: Policy did not inherit organization_id correctly.");
            }
            await client.query('ROLLBACK');
        } catch (e) {
            console.error("FAIL: Relational fallback test error:", e);
            await client.query('ROLLBACK');
        }

        console.log("=====================================");
    } catch(e) {
        console.error("VERIFICATION FAILED", e);
    } finally {
        client.release();
        process.exit(0);
    }
}
verify();
