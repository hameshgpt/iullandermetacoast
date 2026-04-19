import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function run() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    try {
        console.log('Beginning complete runtime data purge for Launch sequence...');
        await pool.query('BEGIN');

        // 1. Telemetry and Audit Logs
        console.log('Clearing telemetry...');
        await pool.query('TRUNCATE TABLE audit_logs CASCADE;');
        await pool.query('TRUNCATE TABLE activities CASCADE;');
        await pool.query('TRUNCATE TABLE system_events CASCADE;');
        await pool.query('TRUNCATE TABLE tasks CASCADE;');
        await pool.query('TRUNCATE TABLE system_tasks CASCADE;');
        await pool.query('TRUNCATE TABLE notes CASCADE;');
        await pool.query('TRUNCATE TABLE documents CASCADE;');
        await pool.query('TRUNCATE TABLE contact_attempts CASCADE;');

        // 2. Financial Engines & Sales
        console.log('Clearing financial structures...');
        await pool.query('TRUNCATE TABLE policy_commissions CASCADE;');
        await pool.query('TRUNCATE TABLE policies CASCADE;');
        await pool.query('TRUNCATE TABLE applications CASCADE;');

        // 3. Leads and Clients
        console.log('Clearing entity pipelines...');
        await pool.query('TRUNCATE TABLE clients CASCADE;');
        await pool.query('TRUNCATE TABLE leads CASCADE;');
        await pool.query('TRUNCATE TABLE lead_assignments CASCADE;');
        await pool.query('TRUNCATE TABLE recruiting_candidates CASCADE;');
        
        // 4. Test Agents / Logins
        console.log('Clearing test user accounts...');
        const res = await pool.query(`
            DELETE FROM users 
            WHERE email LIKE '%@metacoast.local' 
               OR first_name = 'Test';
        `);
        console.log(`Purged ${res.rowCount} test users.`);

        await pool.query('COMMIT');
        console.log('Database successfully wiped of all telemetry, sales, leads, and operational structures.');
        console.log('Configuration matrices (Users, Carriers, Comp Schedules, Lead Sources) remain structurally intact.');

    } catch (e) {
        await pool.query('ROLLBACK');
        console.error('Purge Failed. Rolled back immediately:', e);
    } finally {
        await pool.end();
    }
}
run();
