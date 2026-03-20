const { Client } = require('pg');
require('dotenv').config({ path: '.env' }); // try .env
require('dotenv').config({ path: '.env.local' });

async function migrate() {
    console.log('Connecting to Neon via pg...');
    
    const client = new Client({
        connectionString: process.env.POSTGRES_URL,
        ssl: { rejectUnauthorized: false }
    });
    
    try {
        await client.connect();
        
        console.log('Altering leads table...');
        await client.query(`ALTER TABLE leads DROP COLUMN IF EXISTS age CASCADE;`);
        await client.query(`ALTER TABLE leads DROP COLUMN IF EXISTS booking_reason CASCADE;`);
        await client.query(`ALTER TABLE leads DROP COLUMN IF EXISTS investment_accounts CASCADE;`);
        
        // Add savings_range (IF NOT EXISTS requires DO block in older pg, but let's just try to add it and catch if it exists)
        try {
            await client.query(`ALTER TABLE leads ADD COLUMN savings_range TEXT NULL;`);
        } catch (e) {
            console.log('savings_range column already exists or error:', e.message);
        }
        
        console.log('Creating agent_applications table...');
        await client.query(`
            CREATE TABLE IF NOT EXISTS agent_applications (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                created_at TIMESTAMPTZ DEFAULT now(),
                first_name TEXT NOT NULL,
                last_name TEXT NOT NULL,
                email TEXT NOT NULL,
                phone TEXT NOT NULL,
                npn TEXT NULL,
                licensed TEXT NULL,
                experience TEXT NULL
            );
        `);
        
        console.log('Migration successful!');
    } catch (err) {
        console.error('Migration failed:', err);
    } finally {
        await client.end();
    }
}

migrate();
