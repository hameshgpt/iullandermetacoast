import { neon } from '@neondatabase/serverless';
import 'dotenv/config';
const sql = neon(process.env.DATABASE_URL!);
async function run() {
    const rules = await sql`SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'organization_user_comp_rules'`;
    console.log("organization_user_comp_rules:", rules.map(r => r.column_name).join(', '));
    const contracts = await sql`SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'organization_contracts'`;
    console.log("organization_contracts:", contracts.map(r => r.column_name).join(', '));
}
run();
