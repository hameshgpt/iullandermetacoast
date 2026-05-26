import { Client } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

async function run() {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    // 1. Find the real Kaleb user
    const kRes = await client.query(`SELECT id FROM users WHERE first_name = 'Kaleb' AND last_name = '' AND id != '7013b05c-5594-42fa-b5e3-05b29dd1601d'`);
    if (kRes.rows.length === 0) throw new Error("Real Kaleb not found");
    const realKalebId = kRes.rows[0].id;
    console.log("Real Kaleb:", realKalebId);

    // 2. Update apps and policies
    await client.query(`UPDATE applications SET agent_id = $1 WHERE agent_id = '7013b05c-5594-42fa-b5e3-05b29dd1601d'`, [realKalebId]);
    await client.query(`UPDATE policies SET agent_id = $1 WHERE agent_id = '7013b05c-5594-42fa-b5e3-05b29dd1601d'`, [realKalebId]);
    await client.query(`UPDATE sold_import_rows SET matched_agent_id = $1 WHERE matched_agent_id = '7013b05c-5594-42fa-b5e3-05b29dd1601d'`, [realKalebId]);

    // 3. Mark Vinny/Kaleb as inactive/deleted or rename
    await client.query(`DELETE FROM users WHERE id = '7013b05c-5594-42fa-b5e3-05b29dd1601d'`);
    console.log("Deleted fake Vinny/Kaleb user.");

    await client.end();
}
run();
