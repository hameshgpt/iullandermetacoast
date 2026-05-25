if (process.env.NODE_ENV === "production" && process.env.CONFIRM_DANGEROUS_ACTION !== "true") { console.error("DANGEROUS ACTION ABORTED. Set CONFIRM_DANGEROUS_ACTION=true"); process.exit(1); }
const { Pool } = require('pg');

if (!process.env.DATABASE_URL) { console.error('DATABASE_URL env var required'); process.exit(1); }

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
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
            'activities'
        ];
        
        console.log('Truncating operational tables...');
        
        await client.query(`TRUNCATE TABLE ${tablesToTruncate.join(', ')} CASCADE;`);
        
        console.log('Purging resiliency test agents...');
        await client.query(`DELETE FROM users WHERE email LIKE '%@test.domain'`);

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
