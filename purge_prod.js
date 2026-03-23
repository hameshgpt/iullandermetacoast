const { Pool } = require('pg');

const pool = new Pool({
    connectionString: 'postgresql://neondb_owner:npg_eD5dQhmv2kNH@ep-curly-king-aimfgfhk-pooler.c-4.us-east-1.aws.neon.tech/neondb?sslmode=require',
    max: 10,
    idleTimeoutMillis: 30000,
});

async function purge() {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        
        const tablesToTruncate = [
            'clients',
            'applications',
            'policies',
            'tasks',
            'notes',
            'leads',
            'lead_assignments',
            'contact_attempts',
            'documents',
            'agent_achievements',
            'recruiting_candidates',
            'agent_applications',
            'performance_records',
            'policy_commissions',
            'carrier_imports',
            'carrier_import_rows',
            'system_events',
            'audit_logs',
            'system_notifications',
            'page_views',
            'activities'
        ];
        
        console.log('Truncating operational tables...');
        
        await client.query(`TRUNCATE TABLE ${tablesToTruncate.join(', ')} CASCADE;`);
        
        await client.query('COMMIT');
        console.log('Successfully purged all test data. Production is clean for launch.');
    } catch (e) {
        await client.query('ROLLBACK');
        console.error('Error during purge:', e);
    } finally {
        client.release();
        await pool.end();
    }
}

purge();
