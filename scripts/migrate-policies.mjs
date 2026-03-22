import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL || process.env.POSTGRES_URL
});

async function run() {
    try {
        console.log('Running Policy Schema Extrusions...');
        await pool.query(`
            ALTER TABLE applications ADD COLUMN IF NOT EXISTS face_amount DECIMAL(12,2) DEFAULT NULL;
            
            ALTER TABLE policies ADD COLUMN IF NOT EXISTS product_type TEXT DEFAULT NULL;
            ALTER TABLE policies ADD COLUMN IF NOT EXISTS face_amount DECIMAL(12,2) DEFAULT NULL;
            ALTER TABLE policies ADD COLUMN IF NOT EXISTS annual_premium DECIMAL(12,2) DEFAULT NULL;
            ALTER TABLE policies ADD COLUMN IF NOT EXISTS placed_date TIMESTAMPTZ DEFAULT NULL;

            -- Migrate existing policy data natively matching Applications if exists
            UPDATE policies p
            SET product_type = a.product_type,
                face_amount = a.face_amount,
                annual_premium = a.annual_premium
            FROM applications a
            WHERE p.application_id = a.id AND p.product_type IS NULL;
        `);
        console.log('Policy schema migrated successfully!');
    } catch (e) {
        console.error('Migration failed:', e);
    } finally {
        await pool.end();
    }
}

run();
