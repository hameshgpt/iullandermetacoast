import { neon } from '@neondatabase/serverless';
import 'dotenv/config';
const sql = neon(process.env.DATABASE_URL!);
async function run() {
    const res = await sql`SELECT column_name FROM information_schema.columns WHERE table_name = 'organization_user_comp_rules'`;
    console.log(res.map(r => r.column_name));
}
run();
