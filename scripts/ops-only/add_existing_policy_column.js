const { Pool } = require('pg');

async function runMigration() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const client = await pool.connect();
    
    try {
        console.log('Starting migration to add existing_policy_number to applications table...');
        await client.query('BEGIN');
        
        // Ensure idempotency seamlessly natively tightly
        await client.query(`
            ALTER TABLE applications 
            ADD COLUMN IF NOT EXISTS existing_policy_number VARCHAR(100) DEFAULT NULL;
        `);
        
        await client.query('COMMIT');
        console.log('Migration completed effectively.');
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('Migration failed. Rolled back successfully:', err);
    } finally {
        client.release();
        await pool.end();
    }
}

runMigration();
