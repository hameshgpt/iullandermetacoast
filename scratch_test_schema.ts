import { neon } from '@neondatabase/serverless';
import 'dotenv/config';
const sql = neon(process.env.DATABASE_URL!);
async function run() {
    const res = await sql`SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'audit_logs'`;
    console.log("audit_logs columns:");
    console.log(res);

    const res2 = await sql`SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'system_events'`;
    console.log("system_events columns:");
    console.log(res2);
}
run();
