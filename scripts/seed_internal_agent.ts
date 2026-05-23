import { pool } from '../lib/db/pool.ts';

async function seed() {
    const res = await pool.query("INSERT INTO users (first_name, last_name, email, password_hash, role, status) VALUES ('Internal', 'Agent', 'internal_agent_' || extract(epoch from now()) || '@metacoast.com', 'test', 'AGENT', 'ACTIVE') RETURNING id");
    const agentId = res.rows[0].id;
    
    const hqOrgRes = await pool.query("SELECT id FROM organizations WHERE name = 'Meta Coast Financial' LIMIT 1");
    const hqOrgId = hqOrgRes.rows[0].id;
    
    await pool.query("INSERT INTO organization_memberships (organization_id, user_id, membership_role, is_active) VALUES ($1, $2, 'ORG_AGENT', true)", [hqOrgId, agentId]);
    
    console.log('Test agent created:', agentId);
    process.exit(0);
}
seed();
