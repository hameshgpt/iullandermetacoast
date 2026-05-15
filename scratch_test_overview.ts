import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });

async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    try {
        const inviteRes = await pool.query(`SELECT status, sent_at, accepted_at, email FROM agency_invites WHERE organization_id = $1 AND role IN ('ORG_OWNER', 'ORG_ADMIN') ORDER BY sent_at DESC LIMIT 1`, ['27fe16ed-3499-456d-9e21-189f6372a8f2']);
        console.log(inviteRes.rows);
    } catch(e: any) {
        console.error(e.message);
    }
    await pool.end();
}
run().catch(console.error);
