import { Pool } from 'pg';
import { PaidMediaAutoResolverService } from '../lib/services/paid-media-auto-resolver.service';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const connectionString = (process.env.DATABASE_URL || process.env.POSTGRES_URL)?.trim().replace(/^"|"$/g, '');
const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false }
});

async function run() {
    const client = await pool.connect();
    try {
        const suggestions = await PaidMediaAutoResolverService.suggestMappings(client as any);
        console.log(`Generated ${suggestions.length} suggestions:`);
        console.log(JSON.stringify(suggestions, null, 2));
    } finally {
        client.release();
        await pool.end();
    }
}
run().catch(console.error);
