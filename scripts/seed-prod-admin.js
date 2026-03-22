const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: '.env.production.local' });

async function seed() {
    const pool = new Pool({
        connectionString: process.env.POSTGRES_URL,
        ssl: { rejectUnauthorized: false }
    });

    try {
        console.log('--- SEEDING ADMIN DEV CREDENTIAL ---');
        const hash = await bcrypt.hash('GoLive2026!', 10);
        
        await pool.query(`
            INSERT INTO users (first_name, last_name, email, role, password_hash, status)
            VALUES ('Admin', 'Root', 'admin@mcf.local', 'ADMIN', $1, 'ACTIVE')
            ON CONFLICT (email) DO UPDATE 
            SET role = 'ADMIN', status = 'ACTIVE', password_hash = EXCLUDED.password_hash
        `, [hash]);
        
        console.log('✅ Admin ID admin@mcf.local successfully seeded.');
    } catch (e) {
        console.error('Fatal Seed Error:', e);
    } finally {
        await pool.end();
    }
}
seed();
