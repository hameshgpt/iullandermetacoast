/**
 * QA Data Setup Script — Phase 1
 * 
 * Creates a controlled QA downline agency with owner and 3 agents,
 * plus 3 test clients assigned to those agents.
 *
 * All records use deterministic UUIDs with 'qa' prefix for easy cleanup.
 * All user records have is_test_data = true.
 *
 * Password for all QA users: QaTest2026!
 *
 * Usage: node scripts/dev-only/qa_setup.js
 * Cleanup: node scripts/dev-only/qa_cleanup.js
 */

const { Pool } = require('pg');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// Deterministic UUIDs for all QA records
const QA_IDS = {
    org:    'qa000000-0000-0000-0000-000000000001',
    owner:  'qa000000-0000-0000-0000-000000000010',
    agent1: 'qa000000-0000-0000-0000-000000000011',
    agent2: 'qa000000-0000-0000-0000-000000000012',
    agent3: 'qa000000-0000-0000-0000-000000000013',
    client1:'qa000000-0000-0000-0000-000000000021',
    client2:'qa000000-0000-0000-0000-000000000022',
    client3:'qa000000-0000-0000-0000-000000000023',
};

const MASTER_ORG_ID = '00000000-0000-0000-0000-000000000001';

// Bcrypt hash for 'QaTest2026!' (12 rounds)
const PASSWORD_HASH = '$2b$12$xZhHQY.z39.apqiSqkD5neWieWsMrv.wcuzdCq.awr9v0H/.9Sm8C';

async function setup() {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // -------------------------------------------------------
        // 1. Create QA Downline Agency
        // -------------------------------------------------------
        await client.query(`
            INSERT INTO organizations (id, name, legal_name, org_type, parent_organization_id, is_active)
            VALUES ($1, 'QA Downline Agency', 'QA Downline Agency LLC', 'DOWNLINE_AGENCY', $2, true)
            ON CONFLICT (id) DO NOTHING
        `, [QA_IDS.org, MASTER_ORG_ID]);
        console.log('✅ Created organization: QA Downline Agency', QA_IDS.org);

        // -------------------------------------------------------
        // 2. Create QA Owner (MANAGER role, ORG_OWNER membership)
        // -------------------------------------------------------
        await client.query(`
            INSERT INTO users (id, first_name, last_name, email, role, password_hash, status, is_active, is_test_data, session_version, organization_id)
            VALUES ($1, 'QA', 'Owner', 'qa.owner@metacoast.test', 'MANAGER', $2, 'ACTIVE', true, true, 1, $3)
            ON CONFLICT (id) DO NOTHING
        `, [QA_IDS.owner, PASSWORD_HASH, QA_IDS.org]);
        console.log('✅ Created user: qa.owner@metacoast.test (MANAGER)', QA_IDS.owner);

        // Update org owner reference
        await client.query(`
            UPDATE organizations SET owner_user_id = $1 WHERE id = $2
        `, [QA_IDS.owner, QA_IDS.org]);

        // -------------------------------------------------------
        // 3. Create QA Agents (AGENT role, ORG_AGENT membership)
        // -------------------------------------------------------
        const agents = [
            { id: QA_IDS.agent1, fn: 'QA Agent', ln: 'One', email: 'qa.agent1@metacoast.test' },
            { id: QA_IDS.agent2, fn: 'QA Agent', ln: 'Two', email: 'qa.agent2@metacoast.test' },
            { id: QA_IDS.agent3, fn: 'QA Agent', ln: 'Three', email: 'qa.agent3@metacoast.test' },
        ];

        for (const a of agents) {
            await client.query(`
                INSERT INTO users (id, first_name, last_name, email, role, password_hash, status, is_active, is_test_data, session_version, organization_id)
                VALUES ($1, $2, $3, $4, 'AGENT', $5, 'ACTIVE', true, true, 1, $6)
                ON CONFLICT (id) DO NOTHING
            `, [a.id, a.fn, a.ln, a.email, PASSWORD_HASH, QA_IDS.org]);
            console.log(`✅ Created user: ${a.email} (AGENT)`, a.id);
        }

        // -------------------------------------------------------
        // 4. Create Organization Memberships
        // -------------------------------------------------------
        // Owner membership (ORG_OWNER, no reports_to)
        await client.query(`
            INSERT INTO organization_memberships (organization_id, user_id, membership_role, reports_to_user_id, is_primary, is_active)
            VALUES ($1, $2, 'ORG_OWNER', NULL, true, true)
            ON CONFLICT DO NOTHING
        `, [QA_IDS.org, QA_IDS.owner]);
        console.log('✅ Created membership: owner → ORG_OWNER');

        // Agent memberships (ORG_AGENT, report to owner)
        for (const a of agents) {
            await client.query(`
                INSERT INTO organization_memberships (organization_id, user_id, membership_role, reports_to_user_id, is_primary, is_active)
                VALUES ($1, $2, 'ORG_AGENT', $3, true, true)
                ON CONFLICT DO NOTHING
            `, [QA_IDS.org, a.id, QA_IDS.owner]);
            console.log(`✅ Created membership: ${a.ln} → ORG_AGENT (reports to owner)`);
        }

        // -------------------------------------------------------
        // 5. Create QA Clients
        // -------------------------------------------------------
        const clients = [
            { id: QA_IDS.client1, fn: 'QA Client', ln: 'One', agentId: QA_IDS.agent1, phone: '5550001001', email: 'qa.client1@metacoast.test' },
            { id: QA_IDS.client2, fn: 'QA Client', ln: 'Two', agentId: QA_IDS.agent2, phone: '5550001002', email: 'qa.client2@metacoast.test' },
            { id: QA_IDS.client3, fn: 'QA Client', ln: 'Three', agentId: QA_IDS.agent3, phone: '5550001003', email: 'qa.client3@metacoast.test' },
        ];

        for (const c of clients) {
            await client.query(`
                INSERT INTO clients (id, first_name, last_name, assigned_agent_id, phone, phone_normalized, email, email_normalized, status)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'ACTIVE')
                ON CONFLICT (id) DO NOTHING
            `, [c.id, c.fn, c.ln, c.agentId, c.phone, c.phone.replace(/\D/g, ''), c.email, c.email.toLowerCase()]);
            console.log(`✅ Created client: ${c.fn} ${c.ln} → assigned to agent ${c.agentId}`);
        }

        await client.query('COMMIT');

        // -------------------------------------------------------
        // 6. Summary
        // -------------------------------------------------------
        console.log('\n========================================');
        console.log('QA SETUP COMPLETE');
        console.log('========================================');
        console.log('\nOrganization:');
        console.log(`  QA Downline Agency: ${QA_IDS.org}`);
        console.log('\nUsers (password: QaTest2026!):');
        console.log(`  qa.owner@metacoast.test  (MANAGER/ORG_OWNER): ${QA_IDS.owner}`);
        console.log(`  qa.agent1@metacoast.test (AGENT/ORG_AGENT):   ${QA_IDS.agent1}`);
        console.log(`  qa.agent2@metacoast.test (AGENT/ORG_AGENT):   ${QA_IDS.agent2}`);
        console.log(`  qa.agent3@metacoast.test (AGENT/ORG_AGENT):   ${QA_IDS.agent3}`);
        console.log('\nClients:');
        console.log(`  QA Client One   → Agent 1: ${QA_IDS.client1}`);
        console.log(`  QA Client Two   → Agent 2: ${QA_IDS.client2}`);
        console.log(`  QA Client Three → Agent 3: ${QA_IDS.client3}`);
        console.log('\nAll users have is_test_data = true');
        console.log('Cleanup: node scripts/dev-only/qa_cleanup.js');

    } catch (err) {
        await client.query('ROLLBACK');
        console.error('❌ QA Setup FAILED — rolled back:', err.message);
        throw err;
    } finally {
        client.release();
        await pool.end();
    }
}

setup().catch(e => { console.error(e); process.exit(1); });
