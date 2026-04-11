const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

const p = new Pool({
  connectionString: 'postgresql://neondb_owner:REDACTED_NEON_TOKEN@REDACTED_NEON_POOLER_HOST/neondb?sslmode=require'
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
