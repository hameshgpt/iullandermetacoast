require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');
const fs = require('fs');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function verify() {
    const client = await pool.connect();
    try {
        console.log("=== Extended Phase 4 Verification ===");

        // 1. users.organization_id null count
        let res = await client.query(`SELECT COUNT(*) as cnt FROM users WHERE organization_id IS NULL`);
        console.log(`users.organization_id NULL count: ${res.rows[0].cnt}`);

        // 2. active users count vs active primary organization_memberships count
        res = await client.query(`SELECT COUNT(*) as cnt FROM users WHERE status = 'ACTIVE'`);
        const activeUsers = res.rows[0].cnt;
        res = await client.query(`SELECT COUNT(*) as cnt FROM organization_memberships WHERE is_active = true AND is_primary = true`);
        const activeMemberships = res.rows[0].cnt;
        console.log(`Active Users: ${activeUsers} | Active Primary Memberships: ${activeMemberships}`);

        // 3. duplicate active primary memberships
        res = await client.query(`
            SELECT user_id, COUNT(*) as cnt 
            FROM organization_memberships 
            WHERE is_primary = true AND is_active = true 
            GROUP BY user_id HAVING COUNT(*) > 1
        `);
        console.log(`Duplicate active primary memberships: ${res.rows.length}`);

        // 4. organization_memberships with invalid reports_to_user_id
        res = await client.query(`
            SELECT m.id 
            FROM organization_memberships m
            LEFT JOIN organization_memberships rm ON m.reports_to_user_id = rm.user_id AND rm.is_primary = true AND rm.is_active = true
            WHERE m.reports_to_user_id IS NOT NULL 
              AND (rm.id IS NULL OR m.organization_id != rm.organization_id)
        `);
        console.log(`Memberships with invalid reports_to_user_id (outside org or missing): ${res.rows.length}`);

        // 5. row counts before/after backfill for all touched tables
        const preflight = JSON.parse(fs.readFileSync('phase0_preflight_snapshot.json', 'utf8'));
        const tables = [
            'users',
            'leads',
            'clients',
            'applications',
            'policies',
            'policy_commissions',
            'agent_paid_media_facts',
            'agent_paid_media_intelligence'
        ];
        console.log("Row counts compared to Phase 0 snapshot:");
        for (const table of tables) {
            res = await client.query(`SELECT COUNT(*) as cnt FROM ${table}`);
            const currentCount = parseInt(res.rows[0].cnt, 10);
            const prevCount = preflight[table];
            console.log(`- ${table}: Before=${prevCount}, After=${currentCount} (${currentCount === prevCount ? 'MATCH' : 'MISMATCH'})`);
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
