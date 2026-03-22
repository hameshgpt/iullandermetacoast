import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
import { db } from '../lib/db/vercel-mock';

async function main() {
    const client = await db.connect();
    try {
        await client.query('BEGIN');
        
        console.log('1. Creating system_events table...');
        await client.query(`
            CREATE TABLE IF NOT EXISTS system_events (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                event_type VARCHAR(100) NOT NULL,
                entity_type VARCHAR(100) NOT NULL,
                entity_id UUID NOT NULL,
                actor_user_id UUID,
                payload JSONB,
                created_at TIMESTAMPTZ DEFAULT now()
            );
        `);
        
        console.log('2. Updating users table with status fields...');
        // Alter users
        await client.query(`
            ALTER TABLE users 
            ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE,
            ADD COLUMN IF NOT EXISTS disabled_at TIMESTAMPTZ,
            ADD COLUMN IF NOT EXISTS disabled_reason TEXT;
        `);

        console.log('3. Updating recruiting_candidates with ownership and SLA fields...');
        await client.query(`
            ALTER TABLE recruiting_candidates
            ADD COLUMN IF NOT EXISTS owner_user_id UUID,
            ADD COLUMN IF NOT EXISTS last_action_by_user_id UUID,
            ADD COLUMN IF NOT EXISTS last_action_at TIMESTAMPTZ,
            ADD COLUMN IF NOT EXISTS stage_changed_at TIMESTAMPTZ DEFAULT now();
        `);

        console.log('4. Updating clients table with ownership fields...');
        await client.query(`
            ALTER TABLE clients
            ADD COLUMN IF NOT EXISTS owner_user_id UUID,
            ADD COLUMN IF NOT EXISTS last_action_by_user_id UUID,
            ADD COLUMN IF NOT EXISTS last_action_at TIMESTAMPTZ;
        `);

        console.log('5. Updating policies table with ownership fields...');
        await client.query(`
            ALTER TABLE policies
            ADD COLUMN IF NOT EXISTS owner_user_id UUID,
            ADD COLUMN IF NOT EXISTS last_action_by_user_id UUID,
            ADD COLUMN IF NOT EXISTS last_action_at TIMESTAMPTZ;
        `);

        // Update ownership alignment where possible
        // Recruiting currently uses assigned_recruiter_id. 
        // We will sync it to owner_user_id just to be safe.
        console.log('6. Seeding owner_user_id from existing assignments in recruiting_candidates...');
        await client.query(`
            UPDATE recruiting_candidates 
            SET owner_user_id = assigned_recruiter_id, last_action_at = updated_at
            WHERE owner_user_id IS NULL AND assigned_recruiter_id IS NOT NULL;
        `);
        
        await client.query('COMMIT');
        console.log('Phase 21 Schema Migration Complete!');
    } catch (e) {
        await client.query('ROLLBACK');
        console.error('Migration failed:', e);
    } finally {
        client.release();
    }
}

main().catch(console.error);
