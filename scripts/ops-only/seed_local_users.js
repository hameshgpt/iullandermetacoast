const { Pool } = require('pg');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');

dotenv.config({ path: '.env.local' });

function assertSafeEnv() {
  const dbUrl = process.env.DATABASE_URL || '';
  const nodeEnv = process.env.NODE_ENV || 'development';

  if (!['development', 'test', 'local'].includes(nodeEnv)) {
    throw new Error(`Refusing to seed test users outside local/dev env. NODE_ENV=${nodeEnv}`);
  }

  const suspiciousProdMarkers = ['rds.amazonaws.com', 'prod', 'production'];
  if (suspiciousProdMarkers.some(m => dbUrl.toLowerCase().includes(m))) {
    throw new Error('Refusing to seed test users against a suspicious non-local DATABASE_URL');
  }

  if (!dbUrl) {
    throw new Error('DATABASE_URL is missing');
  }
}

async function seedTestUsers() {
  assertSafeEnv();

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();

  try {
    console.log('Seeding LOCAL-ONLY test credentials...');
    const passwordHash = await bcrypt.hash('password123', 10);

    await client.query('BEGIN');

    const users = [
      {
        email: 'test_agent@metacoast.local',
        role: 'AGENT',
        first_name: 'Test',
        last_name: 'Agent',
      },
      {
        email: 'test_admin@metacoast.local',
        role: 'ADMIN',
        first_name: 'Test',
        last_name: 'Admin',
      },
    ];

    for (const u of users) {
      await client.query(
        `
        INSERT INTO users (id, email, password_hash, role, status, first_name, last_name)
        VALUES (gen_random_uuid(), $1, $2, $3, 'ACTIVE', $4, $5)
        ON CONFLICT (email)
        DO UPDATE SET
          password_hash = EXCLUDED.password_hash,
          role = EXCLUDED.role,
          status = 'ACTIVE',
          first_name = EXCLUDED.first_name,
          last_name = EXCLUDED.last_name
        `,
        [u.email, passwordHash, u.role, u.first_name, u.last_name]
      );
    }

    await client.query('COMMIT');

    console.log('SUCCESS:');
    console.log('AGENT: test_agent@metacoast.local / password123');
    console.log('ADMIN: test_admin@metacoast.local / password123');
  } catch (e) {
    await client.query('ROLLBACK');
    console.error('DB Error:', e);
    throw e;
  } finally {
    client.release();
    await pool.end();
  }
}

seedTestUsers().catch((err) => {
  console.error(err);
  process.exit(1);
});
