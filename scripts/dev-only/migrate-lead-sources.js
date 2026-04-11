const { Pool } = require('pg');
require('dotenv').config({ path: '.env.production.local' });

async function migrate() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL, ssl: { rejectUnauthorized: false } });
    const client = await pool.connect();
    
    try {
        console.log("Starting Migration Transactions...");
        await client.query('BEGIN');
        
        // 1. Create lead_sources table
        await client.query(`
            CREATE TABLE IF NOT EXISTS lead_sources (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                name VARCHAR(255) UNIQUE NOT NULL,
                is_active BOOLEAN DEFAULT true,
                sort_order INTEGER DEFAULT 0,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
            );
        `);
        
        // 2. Add lead_source_id to applications
        await client.query(`
            ALTER TABLE applications 
            ADD COLUMN IF NOT EXISTS lead_source_id UUID REFERENCES lead_sources(id);
        `);
        
        // 3. Check if lead_source string column exists before proceeding
        const cols = await client.query(`
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_name='applications' AND column_name='lead_source';
        `);
        
        if (cols.rows.length > 0) {
            console.log("Old 'lead_source' column exists. Migrating existing distinct string origins...");
            const res = await client.query(`SELECT DISTINCT lead_source FROM applications WHERE lead_source IS NOT NULL;`);
            
            for (const row of res.rows) {
                const name = row.lead_source;
                // Avoid empty strings
                if (!name || name.trim() === '') continue;

                console.log("Migrating source: " + name);
                const insertRes = await client.query(`
                    INSERT INTO lead_sources (name) VALUES ($1)
                    ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
                    RETURNING id;
                `, [name]);
                
                const newId = insertRes.rows[0].id;
                
                // 4. Update existing records
                await client.query(`
                    UPDATE applications SET lead_source_id = $1 WHERE lead_source = $2;
                `, [newId, name]);
            }
            
            // 5. Drop the legacy column
            console.log("Dropping old lead_source column...");
            await client.query(`
                ALTER TABLE applications DROP COLUMN lead_source;
            `);
        } else {
            console.log("Skipping data migration: lead_source column already dropped.");
        }
        
        await client.query('COMMIT');
        console.log("MIGRATION COMPLETE!");
    } catch (e) {
        await client.query('ROLLBACK');
        console.error("Migration failed:", e);
    } finally {
        client.release();
        await pool.end();
    }
}

migrate();
