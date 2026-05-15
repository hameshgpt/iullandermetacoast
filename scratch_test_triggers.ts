import { neon } from '@neondatabase/serverless';
import 'dotenv/config';
const sql = neon(process.env.DATABASE_URL!);
async function run() {
    const res = await sql`SELECT event_object_table, trigger_name, event_manipulation, action_statement FROM information_schema.triggers`;
    console.log(res);
}
run();
