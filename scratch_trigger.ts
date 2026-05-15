import { neon } from '@neondatabase/serverless';
import 'dotenv/config';
const sql = neon(process.env.DATABASE_URL!);
async function run() {
    const res = await sql`SELECT pg_get_triggerdef(oid) as def FROM pg_trigger WHERE tgname LIKE '%comp%'`;
    console.log(res.map(r => r.def).join('\n'));
}
run();
