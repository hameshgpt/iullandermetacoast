import { neon } from '@neondatabase/serverless';
import 'dotenv/config';
const sql = neon(process.env.DATABASE_URL!);
async function run() {
    const res = await sql`SELECT pg_get_functiondef(oid) as def FROM pg_proc WHERE proname = 'validate_comp_rules_strict'`;
    console.log(res[0].def);
}
run();
