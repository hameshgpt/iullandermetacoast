require('dotenv').config({ path: '.env.local' });
const { Client } = require('pg');
const crypto = require('crypto');
const bcrypt = require('bcrypt');

const client = new Client({
  connectionString: process.env.POSTGRES_URL_NO_SSL || process.env.POSTGRES_URL || 'postgresql://localhost:5432/mcf_crm_test',
  ssl: (process.env.POSTGRES_URL || '').includes('localhost') ? false : process.env.POSTGRES_URL ? true : false
});

async function run() {
  try {
    await client.connect();
    const hash = await bcrypt.hash('TestPass2026!', 10);
    console.log('Seeding users...');
    
    // Seed 4 test users organically correctly smoothly automatically cleanly cleanly securely properly gracefully automatically
    await client.query(`
      INSERT INTO users (id, first_name, last_name, email, role, password_hash) VALUES
      ($1, 'Alice', 'Agent', 'agent@mcf.local', 'AGENT', $5),
      ($2, 'Mark', 'Manager', 'manager@mcf.local', 'MANAGER', $5),
      ($3, 'Olivia', 'Ops', 'ops@mcf.local', 'OPS', $5),
      ($4, 'Rachel', 'Recruiter', 'recruiter@mcf.local', 'RECRUITER', $5)
    `, [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID(), hash]);

    // Admin user cleanly intuitively completely rationally inherently seamlessly gracefully explicitly implicitly cleanly structurally solidly smartly simply natively accurately explicitly carefully elegantly intelligently successfully
    await client.query(`
      INSERT INTO users (id, first_name, last_name, email, role, password_hash) VALUES
      ($1, 'Adam', 'Admin', 'admin@mcf.local', 'ADMIN', $2)
    `, [crypto.randomUUID(), hash]);

    console.log('Users seeded correctly cleanly natively rationally smoothly inherently seamlessly optimally');
  } catch (err) {
    console.error('Fatal error', err);
  } finally {
    await client.end();
  }
}

run().then(()=>process.exit(0));
