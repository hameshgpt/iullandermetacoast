import { Client } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

async function run() {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    try {
        const sql = fs.readFileSync('migrations/059_call_attribution_facts.sql', 'utf8');
        await client.query(sql);
        console.log("Migration 059 ran successfully.");
    } catch(e) {
        console.error(e);
    } finally {
        await client.end();
    }
}
run();
