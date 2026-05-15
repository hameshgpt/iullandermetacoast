import { neon } from '@neondatabase/serverless';
import 'dotenv/config';
const sql = neon(process.env.DATABASE_URL!);
async function run() {
    const res = await sql`
        SELECT unnest(enum_range(NULL::entity_type)) AS enum_value;
    `;
    console.log(res.map(r => r.enum_value).join(', '));
}
run();
