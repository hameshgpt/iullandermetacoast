require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function seedQA() {
    try {
        const hash = await bcrypt.hash('password123', 10);
        
        for (const account of [
            { email: 'admin@mcf.local', role: 'ADMIN', first_name: 'Test', last_name: 'Admin' },
            { email: 'agent@mcf.local', role: 'AGENT', first_name: 'Test', last_name: 'Agent' },
            { email: 'recruiter@mcf.local', role: 'RECRUITER', first_name: 'Test', last_name: 'Recruiter' }
        ]) {
            const { rowCount } = await pool.query('UPDATE users SET password_hash = $1, status = $2, is_active = $3 WHERE email = $4', [hash, 'ACTIVE', true, account.email]);
            if (rowCount === 0) {
                await pool.query('INSERT INTO users (first_name, last_name, email, role, password_hash, status, is_active) VALUES ($1, $2, $3, $4, $5, $6, $7)', [account.first_name, account.last_name, account.email, account.role, hash, 'ACTIVE', true]);
            }
        }
        
        console.log('✅ Local QA accounts [admin, agent, recruiter] @mcf.local successfully upserted with password123.');
    } catch(e) {
        console.error(e);
    } finally {
        pool.end();
    }
}

seedQA();
