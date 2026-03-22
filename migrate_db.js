const { Client } = require('pg');
require('dotenv').config({ path: '.env' }); // try .env
require('dotenv').config({ path: '.env.production.local' });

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
        
        console.log('Creating agent_achievements table...');
        await client.query(`
            CREATE TABLE IF NOT EXISTS agent_achievements (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                agent_id TEXT NOT NULL,
                achievement_id TEXT NOT NULL,
                period_key TEXT NOT NULL,
                threshold_value DECIMAL(12, 2) NOT NULL,
                is_viewed BOOLEAN DEFAULT false,
                is_broadcasted BOOLEAN DEFAULT false,
                created_at TIMESTAMPTZ DEFAULT now(),
                UNIQUE(agent_id, achievement_id, period_key)
            );
        `);
        
        console.log('Creating performance_records table...');
        await client.query(`
            CREATE TABLE IF NOT EXISTS performance_records (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                record_type TEXT UNIQUE NOT NULL,
                agent_id TEXT NOT NULL,
                value DECIMAL(12, 2) NOT NULL,
                period_start TIMESTAMPTZ,
                period_end TIMESTAMPTZ,
                achieved_at TIMESTAMPTZ DEFAULT now()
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
