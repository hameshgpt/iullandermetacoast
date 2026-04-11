import { config } from 'dotenv';
config({ path: '.env.local' });
import { pool } from '@/lib/db/pool';

async function verify() {
    const res = await pool.query(`SELECT id, storage_key, s3_key FROM documents ORDER BY created_at DESC LIMIT 3`);
    console.log("DB ROW EXTRACTS FOR DOCUMENTS TABLE:");
    console.log(JSON.stringify(res.rows, null, 2));
    process.exit(0);
}
verify().catch(e => {
    console.log(e.message);
    process.exit(1);
});
