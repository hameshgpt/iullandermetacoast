import { Client } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

async function run() {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    try {
        const columnsToDropNotNull = [
            'time', 'duration_seconds', 'from_phone_raw', 'from_phone_normalized',
            'to_raw', 'to_normalized', 'internal', 'call_type', 'direction', 'answered'
        ];

        for (const col of columnsToDropNotNull) {
            await client.query(`ALTER TABLE call_import_rows ALTER COLUMN ${col} DROP NOT NULL`);
        }
        console.log("Dropped NOT NULL constraints on call_import_rows successfully.");
    } catch (e) {
        console.error(e);
    } finally {
        await client.end();
    }
}
run();
