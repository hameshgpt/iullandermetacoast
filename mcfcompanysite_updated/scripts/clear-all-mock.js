const { Pool } = require('pg');
require('dotenv').config({ path: '.env.local' });
require('dotenv').config({ path: '.env.production.local' });

async function clearAllMockData() {
    const pool = new Pool({
        connectionString: process.env.POSTGRES_URL || process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false }
    });

    try {
        console.log('BEGINNING PRE-LAUNCH DATA PURGE...');

        // Find test users
        const testUsers = await pool.query(`SELECT id, email FROM users WHERE email LIKE '%@test.domain%'`);
        const testUserIds = testUsers.rows.map(u => u.id);

        if (testUserIds.length === 0) {
            console.log('No @test.domain users found. System is clean.');
        } else {
            console.log(`Found ${testUserIds.length} test users to purge.`);

            const idList = testUserIds.map((_, i) => `$${i + 1}`).join(', ');

            // Delete Performance Records
            const pr = await pool.query(`DELETE FROM performance_records WHERE agent_id IN (${idList})`, testUserIds);
            console.log(`- Deleted ${pr.rowCount} performance records`);

            // Delete Applications
            const appQuery = await pool.query(`DELETE FROM applications WHERE agent_id IN (${idList})`, testUserIds);
            console.log(`- Deleted ${appQuery.rowCount} applications`);

            // Delete Achievements
            const achQuery = await pool.query(`DELETE FROM agent_achievements WHERE agent_id IN (${idList})`, testUserIds);
            console.log(`- Deleted ${achQuery.rowCount} achievements`);

            // Delete Users
            const userQuery = await pool.query(`DELETE FROM users WHERE id IN (${idList})`, testUserIds);
            console.log(`- Deleted ${userQuery.rowCount} mock users`);
        }

        // Delete test clients (assume any test email)
        const clientQuery = await pool.query(`DELETE FROM clients WHERE email LIKE '%@test.domain%' OR email LIKE '%@example.com%'`);
        console.log(`- Deleted ${clientQuery.rowCount} mock clients`);

        console.log('PURGE COMPLETE!');

    } catch (e) {
        console.error('Error during purge:', e);
    } finally {
        await pool.end();
    }
}

clearAllMockData();
