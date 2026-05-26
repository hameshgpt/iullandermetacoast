import { Client } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

async function run() {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    async function checkEnum(enumName) {
        try {
            const res = await client.query(`SELECT enumlabel FROM pg_enum WHERE enumtypid = '${enumName}'::regtype`);
            console.log(`Enum ${enumName}:`, res.rows.map(r => r.enumlabel).join(', '));
        } catch (e) {
            console.log(`Enum ${enumName}: Not found`);
        }
    }

    await checkEnum('application_status');
    await checkEnum('policy_status');
    await checkEnum('product_type');
    await checkEnum('payment_timing');

    await client.end();
}
run();
