require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');
const crypto = require('crypto');
const bcrypt = require('bcrypt');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function verify() {
    const client = await pool.connect();
    try {
        console.log("=== Phase 9 Invites Verification ===");
        await client.query('BEGIN');

        // 1. Get an existing Agency Owner
        const { rows: owners } = await client.query(`
            SELECT u.id as owner_id, m.organization_id 
            FROM users u
            JOIN organization_memberships m ON u.id = m.user_id
            WHERE m.membership_role = 'ORG_OWNER' AND m.is_active = true
            LIMIT 1
        `);
        
        let ownerId, orgId;
        if (!owners.length) {
            // Let's make an owner
            const { rows: orgs } = await client.query(`SELECT id FROM organizations LIMIT 1`);
            orgId = orgs[0].id;
            const { rows: uRes } = await client.query(`INSERT INTO users (first_name, last_name, email, password_hash, role) VALUES ('Test', 'Owner', 'owner@test.com', 'foo', 'MANAGER') RETURNING id`);
            ownerId = uRes[0].id;
            await client.query(`INSERT INTO organization_memberships (organization_id, user_id, membership_role, is_primary, is_active) VALUES ($1, $2, 'ORG_OWNER', true, true)`, [orgId, ownerId]);
        } else {
            ownerId = owners[0].owner_id;
            orgId = owners[0].organization_id;
        }

        // 2. Simulate API Invite Creation
        const rawToken = crypto.randomBytes(32).toString('hex');
        const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

        const { rows: inviteRows } = await client.query(`
            INSERT INTO agency_invites (organization_id, email, first_name, last_name, invited_role, invited_by_user_id, invite_token_hash, expires_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, NOW() + INTERVAL '7 days')
            RETURNING id, status
        `, [orgId, 'newagent@agency.com', 'New', 'Agent', 'ORG_AGENT', ownerId, tokenHash]);

        console.log("SUCCESS: Invite created successfully. ID:", inviteRows[0].id, "Status:", inviteRows[0].status);

        // 3. Test uniqueness constraint
        try {
            await client.query('SAVEPOINT unique_test');
            await client.query(`
                INSERT INTO agency_invites (organization_id, email, first_name, last_name, invited_role, invited_by_user_id, invite_token_hash, expires_at)
                VALUES ($1, $2, $3, $4, $5, $6, $7, NOW() + INTERVAL '7 days')
            `, [orgId, 'newagent@agency.com', 'New', 'Agent', 'ORG_AGENT', ownerId, crypto.createHash('sha256').update('diff_token').digest('hex')]);
            console.error("FAIL: Uniqueness constraint did not block duplicate pending invite.");
            await client.query('RELEASE SAVEPOINT unique_test');
        } catch (e) {
            await client.query('ROLLBACK TO SAVEPOINT unique_test');
            console.log("SUCCESS: Uniqueness constraint correctly blocked duplicate pending invite. Error:", e.message);
        }

        // 4. Simulate API Invite Acceptance
        const password = "SecurePassword123";
        const incomingTokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

        const { rows: pendingInvites } = await client.query(`
            SELECT id, organization_id, email, first_name, last_name, invited_role, status 
            FROM agency_invites WHERE invite_token_hash = $1
        `, [incomingTokenHash]);

        const inviteToAccept = pendingInvites[0];
        
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const { rows: newUserRows } = await client.query(`
            INSERT INTO users (first_name, last_name, email, password_hash, role, organization_id)
            VALUES ($1, $2, lower($3), $4, $5, $6)
            RETURNING id, role
        `, [inviteToAccept.first_name, inviteToAccept.last_name, inviteToAccept.email, hashedPassword, 'AGENT', inviteToAccept.organization_id]);

        const newUserId = newUserRows[0].id;

        await client.query(`
            INSERT INTO organization_memberships (organization_id, user_id, membership_role, is_primary, is_active)
            VALUES ($1, $2, $3, true, true)
        `, [inviteToAccept.organization_id, newUserId, inviteToAccept.invited_role]);

        await client.query(`
            UPDATE agency_invites SET status = 'ACCEPTED', accepted_at = NOW(), updated_at = NOW() WHERE id = $1
            RETURNING status
        `, [inviteToAccept.id]);

        const { rows: checkUser } = await client.query(`
            SELECT u.id, u.role, m.membership_role, m.organization_id 
            FROM users u
            JOIN organization_memberships m ON u.id = m.user_id
            WHERE u.id = $1
        `, [newUserId]);

        console.log("SUCCESS: User provisioned successfully.", {
            userId: checkUser[0].id,
            globalRole: checkUser[0].role,
            orgRole: checkUser[0].membership_role,
            orgId: checkUser[0].organization_id
        });

        const { rows: finalInvite } = await client.query(`SELECT status FROM agency_invites WHERE id = $1`, [inviteToAccept.id]);
        console.log("SUCCESS: Invite status updated to:", finalInvite[0].status);

        await client.query('ROLLBACK');
        console.log("========================================");
    } catch(e) {
        console.error("VERIFICATION FAILED", e);
    } finally {
        client.release();
        process.exit(0);
    }
}
verify();
