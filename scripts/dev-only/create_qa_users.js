const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

if (!process.env.DATABASE_URL) { console.error('DATABASE_URL env var required'); process.exit(1); }

const p = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function run() {
  const hash = await bcrypt.hash('ProdPass2026!', 10);
  const q = `
    INSERT INTO users (first_name, last_name, email, role, password_hash, status)
    VALUES 
      ('Test', 'Agent', 'testagent@metacoastfinancial.com', 'AGENT', $1, 'ACTIVE'),
      ('Admin', 'User', 'admin@metacoastfinancial.com', 'ADMIN', $1, 'ACTIVE'),
      ('Recruiter', 'User', 'recruiter@metacoastfinancial.com', 'RECRUITER', $1, 'ACTIVE')
    ON CONFLICT (email) DO UPDATE SET password_hash = $1;
  `;
  await p.query(q, [hash]);
  console.log("Successfully created missing QA roles.");
  p.end();
}

run().catch(console.error);
