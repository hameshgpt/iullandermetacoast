import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const pool = new Pool({
  connectionString: process.env.POSTGRES_URL || process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function runMigration() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    console.log('Adding SLA columns to recruiting_candidates...');
    // We add columns with defaults.
    await client.query(`
      ALTER TABLE recruiting_candidates
      ADD COLUMN IF NOT EXISTS escalation_level VARCHAR(50) DEFAULT 'NONE',
      ADD COLUMN IF NOT EXISTS sla_status VARCHAR(50) DEFAULT 'HEALTHY',
      ADD COLUMN IF NOT EXISTS is_locked BOOLEAN DEFAULT FALSE;
    `);

    console.log('Creating system_notifications table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS system_notifications (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID REFERENCES users(id) ON DELETE CASCADE,
          type VARCHAR(100) NOT NULL,
          title VARCHAR(255) NOT NULL,
          message TEXT,
          is_read BOOLEAN DEFAULT FALSE,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Create indexes for notifications
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_system_notifications_user_id ON system_notifications(user_id);
      CREATE INDEX IF NOT EXISTS idx_system_notifications_is_read ON system_notifications(is_read);
    `);

    await client.query('COMMIT');
    console.log('Migration completed successfully.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Migration failed:', err);
  } finally {
    client.release();
    pool.end();
  }
}

runMigration();
