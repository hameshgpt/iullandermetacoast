import { sql } from '@vercel/postgres';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function main() {
    try {
        await sql`ALTER TABLE policies ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMP`;
        console.log("Migration successful: Added cancelled_at to policies.");
    } catch (e) {
        console.error("Migration failed", e);
    }
}
main();
