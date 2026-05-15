import { neon } from '@neondatabase/serverless';
import 'dotenv/config';
const sql = neon(process.env.DATABASE_URL!);
async function run() {
    const res = await sql`SELECT action_type, entity_type FROM audit_logs ORDER BY created_at DESC LIMIT 20`;
    console.log(res);
}
run();
