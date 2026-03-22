const { Pool } = require('pg');
require('dotenv').config({ path: '.env.production.local' });

async function migrate() {
    const pool = new Pool({
        connectionString: process.env.POSTGRES_URL,
        ssl: { rejectUnauthorized: false }
    });

    try {
        console.log('--- COMPREHENSIVE TABLE CREATION MIGRATION v3 ---\n');

        // 1. system_events
        await pool.query(`
            CREATE TABLE IF NOT EXISTS system_events (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                event_type VARCHAR(50) NOT NULL,
                entity_type VARCHAR(50) NOT NULL,
                entity_id UUID NOT NULL,
                actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
                payload JSONB,
                created_at TIMESTAMPTZ DEFAULT NOW()
            )
        `);
        console.log('✅ system_events');

        // 2. audit_logs
        await pool.query(`
            CREATE TABLE IF NOT EXISTS audit_logs (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                user_id UUID REFERENCES users(id) ON DELETE SET NULL,
                action_type VARCHAR(50) NOT NULL,
                entity_type VARCHAR(50),
                entity_id UUID,
                old_values JSONB,
                new_values JSONB,
                source VARCHAR(50) DEFAULT 'ADMIN',
                created_at TIMESTAMPTZ DEFAULT NOW()
            )
        `);
        console.log('✅ audit_logs');

        // 3. system_notifications
        await pool.query(`
            CREATE TABLE IF NOT EXISTS system_notifications (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                user_id UUID REFERENCES users(id) ON DELETE CASCADE,
                type VARCHAR(50) NOT NULL,
                title VARCHAR(255) NOT NULL,
                message TEXT,
                read BOOLEAN DEFAULT FALSE,
                created_at TIMESTAMPTZ DEFAULT NOW()
            )
        `);
        console.log('✅ system_notifications');

        // 4. activities
        await pool.query(`
            CREATE TABLE IF NOT EXISTS activities (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                user_id UUID REFERENCES users(id) ON DELETE SET NULL,
                entity_type VARCHAR(50),
                entity_id UUID,
                activity_type VARCHAR(50) NOT NULL,
                description TEXT,
                created_at TIMESTAMPTZ DEFAULT NOW()
            )
        `);
        console.log('✅ activities');

        // 5. agent_achievements
        await pool.query(`
            CREATE TABLE IF NOT EXISTS agent_achievements (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                agent_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                achievement_id VARCHAR(50) NOT NULL,
                period_key VARCHAR(20),
                threshold_value NUMERIC,
                created_at TIMESTAMPTZ DEFAULT NOW(),
                UNIQUE(agent_id, achievement_id, period_key)
            )
        `);
        console.log('✅ agent_achievements');

        // 6. performance_records
        await pool.query(`
            CREATE TABLE IF NOT EXISTS performance_records (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                record_type VARCHAR(50) NOT NULL,
                agent_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                value NUMERIC NOT NULL DEFAULT 0,
                period_start DATE,
                period_end DATE,
                achieved_at TIMESTAMPTZ DEFAULT NOW(),
                created_at TIMESTAMPTZ DEFAULT NOW()
            )
        `);
        console.log('✅ performance_records');

        // 7. leads
        await pool.query(`
            CREATE TABLE IF NOT EXISTS leads (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                first_name VARCHAR(100),
                last_name VARCHAR(100),
                email VARCHAR(255),
                phone VARCHAR(50),
                source VARCHAR(50),
                status VARCHAR(20) DEFAULT 'NEW',
                assigned_agent_id UUID REFERENCES users(id) ON DELETE SET NULL,
                notes TEXT,
                created_at TIMESTAMPTZ DEFAULT NOW(),
                updated_at TIMESTAMPTZ DEFAULT NOW()
            )
        `);
        console.log('✅ leads');

        // 8. documents
        await pool.query(`
            CREATE TABLE IF NOT EXISTS documents (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                entity_type VARCHAR(50),
                entity_id UUID,
                uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
                file_name VARCHAR(255) NOT NULL,
                file_url TEXT NOT NULL,
                file_type VARCHAR(50),
                file_size INTEGER,
                created_at TIMESTAMPTZ DEFAULT NOW()
            )
        `);
        console.log('✅ documents');

        // 9. tasks
        await pool.query(`
            CREATE TABLE IF NOT EXISTS tasks (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                title VARCHAR(255) NOT NULL,
                description TEXT,
                assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
                created_by UUID REFERENCES users(id) ON DELETE SET NULL,
                entity_type VARCHAR(50),
                entity_id UUID,
                status VARCHAR(20) DEFAULT 'PENDING',
                priority VARCHAR(20) DEFAULT 'MEDIUM',
                due_date TIMESTAMPTZ,
                completed_at TIMESTAMPTZ,
                created_at TIMESTAMPTZ DEFAULT NOW(),
                updated_at TIMESTAMPTZ DEFAULT NOW()
            )
        `);
        console.log('✅ tasks');

        // 10. contact_attempts
        await pool.query(`
            CREATE TABLE IF NOT EXISTS contact_attempts (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                candidate_id UUID REFERENCES recruiting_candidates(id) ON DELETE CASCADE,
                contacted_by UUID REFERENCES users(id) ON DELETE SET NULL,
                method VARCHAR(50),
                outcome VARCHAR(50),
                notes TEXT,
                created_at TIMESTAMPTZ DEFAULT NOW()
            )
        `);
        console.log('✅ contact_attempts');

        // 11. notes
        await pool.query(`
            CREATE TABLE IF NOT EXISTS notes (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                entity_type VARCHAR(50),
                entity_id UUID,
                user_id UUID REFERENCES users(id) ON DELETE SET NULL,
                content TEXT NOT NULL,
                created_at TIMESTAMPTZ DEFAULT NOW(),
                updated_at TIMESTAMPTZ DEFAULT NOW()
            )
        `);
        console.log('✅ notes');

        // 12. carrier_imports
        await pool.query(`
            CREATE TABLE IF NOT EXISTS carrier_imports (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                carrier_id UUID REFERENCES carriers(id) ON DELETE SET NULL,
                imported_by UUID REFERENCES users(id) ON DELETE SET NULL,
                file_name VARCHAR(255),
                status VARCHAR(20) DEFAULT 'PENDING',
                total_rows INTEGER DEFAULT 0,
                processed_rows INTEGER DEFAULT 0,
                error_rows INTEGER DEFAULT 0,
                errors JSONB,
                created_at TIMESTAMPTZ DEFAULT NOW(),
                completed_at TIMESTAMPTZ
            )
        `);
        console.log('✅ carrier_imports');

        // 13. policy_commissions
        await pool.query(`
            CREATE TABLE IF NOT EXISTS policy_commissions (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                policy_id UUID REFERENCES policies(id) ON DELETE CASCADE,
                agent_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                commission_status VARCHAR(20) DEFAULT 'PENDING',
                amount NUMERIC DEFAULT 0,
                paid_at TIMESTAMPTZ,
                created_at TIMESTAMPTZ DEFAULT NOW(),
                updated_at TIMESTAMPTZ DEFAULT NOW()
            )
        `);
        console.log('✅ policy_commissions');

        // Verify
        console.log('\n--- POST-MIGRATION TABLE LIST ---');
        const { rows } = await pool.query(`
            SELECT table_name FROM information_schema.tables 
            WHERE table_schema = 'public' 
            ORDER BY table_name
        `);
        console.log(rows.map(r => r.table_name).join('\n'));

        console.log('\n--- MIGRATION v3 COMPLETE ---');
    } catch (e) {
        console.error('Fatal Migration Error:', e);
    } finally {
        await pool.end();
    }
}
migrate();
