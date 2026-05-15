import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });

async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    try {
        const inviteRes = await pool.query(`SELECT status, created_at as sent_at, accepted_at, email FROM agency_invites WHERE organization_id = $1 AND invited_role IN ('ORG_OWNER', 'ORG_ADMIN') ORDER BY created_at DESC LIMIT 1`, ['27fe16ed-3499-456d-9e21-189f6372a8f2']);
        console.log("inviteRes success:", inviteRes.rows);

        const ownerRes = await pool.query(`
                SELECT 1 FROM organization_memberships om
                JOIN users u ON u.id = om.user_id
                WHERE om.organization_id = $1 AND om.membership_role IN ('ORG_OWNER', 'ORG_ADMIN') AND om.is_active = true AND u.status = 'ACTIVE'
                LIMIT 1
            `, ['27fe16ed-3499-456d-9e21-189f6372a8f2']);
        console.log("ownerRes success", ownerRes.rows);

        const teamRes = await pool.query(`
                SELECT 1 FROM organization_memberships om
                JOIN users u ON u.id = om.user_id
                WHERE om.organization_id = $1 AND om.membership_role IN ('ORG_MANAGER', 'AGENT') AND om.is_active = true AND u.status = 'ACTIVE'
                LIMIT 1
            `, ['27fe16ed-3499-456d-9e21-189f6372a8f2']);
        console.log("teamRes success", teamRes.rows);

        const compRes = await pool.query(`SELECT 1 FROM organization_user_comp_rules WHERE organization_id = $1 AND is_active = true LIMIT 1`, ['27fe16ed-3499-456d-9e21-189f6372a8f2']);
        console.log("compRes success", compRes.rows);

    } catch(e: any) {
        console.error("ERROR CAUGHT:", e.message);
    }
    await pool.end();
}
run().catch(console.error);
