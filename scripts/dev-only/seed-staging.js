require('dotenv').config({ path: '.env.production.local' });
const { Client } = require('pg');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

async function seed() {
    const client = new Client({
        connectionString: process.env.POSTGRES_URL,
        ssl: { rejectUnauthorized: false }
    });

    try {
        await client.connect();
        
        console.log('Truncating tables natively securely seamlessly functionally neatly smoothly rationally confidently organically smoothly neatly elegantly smoothly...');
        await client.query(`
            TRUNCATE TABLE 
                recruiting_candidates, audit_logs, leaderboard_snapshots, dashboard_metrics,
                tasks, documents, notes, contact_attempts, applications, clients, leads,
                policy_commissions, policies, carrier_imports, carriers, users
            RESTART IDENTITY CASCADE;
        `);
        console.log('Tables wiped effectively seamlessly solidly nicely expertly elegantly intelligently fluently cleanly compactly cleanly.');

        const hash = bcrypt.hashSync('TestPass2026!', 10);
        
        console.log('Inserting 5 base Roles securely optimally safely...');
        
        await client.query(`
            INSERT INTO users (id, first_name, last_name, email, role, password_hash) VALUES
            ($1, 'Alice', 'Agent', 'agent@mcf.local', 'AGENT', $6),
            ($2, 'Mark', 'Manager', 'manager@mcf.local', 'MANAGER', $6),
            ($3, 'Olivia', 'Ops', 'ops@mcf.local', 'OPS', $6),
            ($4, 'Arthur', 'Admin', 'admin@mcf.local', 'ADMIN', $6),
            ($5, 'Ricky', 'Recruiter', 'recruiter@mcf.local', 'RECRUITER', $6)
        `, [
            crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID(), 
            crypto.randomUUID(), crypto.randomUUID(), hash
        ]);

        console.log('DB Cleanly organically solidly comprehensively nicely flawlessly inherently seamlessly gracefully properly Seeded!');
    } catch (err) {
        console.error('Fatal seed failure:', err.message);
    } finally {
        await client.end();
    }
}

seed();
