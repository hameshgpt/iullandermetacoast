const { Pool } = require('pg');
const pool = new Pool({ connectionString: "postgresql://neondb_owner:REDACTED_NEON_TOKEN@REDACTED_NEON_POOLER_HOST/neondb?sslmode=require" });

async function prepare() {
    const client = await pool.connect();
    try {
        const hash = "$2b$10$jLlixuu48xpJ05bKg1JOK.tLPmm46sLzDYyAXjmtY9SdNUOA238g.";
        
        // Ensure Admin exists
        await client.query(`
            INSERT INTO users (id, first_name, last_name, email, password_hash, role, status)
            VALUES (gen_random_uuid(), 'Test', 'Admin', 'admin@mcf.local', $1, 'ADMIN', 'ACTIVE')
            ON CONFLICT (email) DO UPDATE SET password_hash = $1
        `, [hash]);
        
        // Ensure Agent exists
        await client.query(`
            INSERT INTO users (id, first_name, last_name, email, password_hash, role, status)
            VALUES (gen_random_uuid(), 'Test', 'Agent', 'agent@mcf.local', $1, 'AGENT', 'ACTIVE')
            ON CONFLICT (email) DO UPDATE SET password_hash = $1
        `, [hash]);

        console.log("Ready for login test. Password is 'password' for admin@mcf.local and agent@mcf.local.");
    } finally {
        client.release();
        pool.end();
    }
}
prepare();
