import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL || process.env.POSTGRES_URL
});

async function run() {
    try {
        console.log('Running Phase 19 DB Migrations...');
        await pool.query(`
            ALTER TABLE applications ADD COLUMN IF NOT EXISTS monthly_premium DECIMAL(12,2) DEFAULT NULL;
            ALTER TABLE policies ADD COLUMN IF NOT EXISTS monthly_premium DECIMAL(12,2) DEFAULT NULL;
            
            -- Existing coverage tracking fields
            ALTER TABLE applications ADD COLUMN IF NOT EXISTS existing_carrier_name TEXT DEFAULT NULL;
            ALTER TABLE applications ADD COLUMN IF NOT EXISTS existing_face_amount DECIMAL(12,2) DEFAULT NULL;
            ALTER TABLE applications ADD COLUMN IF NOT EXISTS existing_monthly_premium DECIMAL(12,2) DEFAULT NULL;
            ALTER TABLE applications ADD COLUMN IF NOT EXISTS existing_annual_premium DECIMAL(12,2) DEFAULT NULL;

            -- Update existing rows to have a default monthly_premium if annual_premium exists
            UPDATE applications SET monthly_premium = annual_premium / 12 WHERE monthly_premium IS NULL AND annual_premium IS NOT NULL;
            UPDATE policies SET monthly_premium = annual_premium / 12 WHERE monthly_premium IS NULL AND annual_premium IS NOT NULL;
        `);
        console.log('Migrations complete!');
    } catch (e) {
        console.error('Migration failed:', e);
    } finally {
        await pool.end();
    }
}

run();
