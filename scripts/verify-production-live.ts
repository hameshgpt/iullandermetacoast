const { Pool } = require('pg');

if (!process.env.DATABASE_URL) { console.error('DATABASE_URL env var required'); process.exit(1); }

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function verifyLive() {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        console.log("=== LIVE PRODUCTION BACKEND VERIFICATION ===");
        
        // Find Agent
        const agentRes = await client.query(`SELECT id FROM users WHERE role = 'AGENT' LIMIT 1`);
        const agentId = agentRes.rows[0].id;
        
        // Test 1: Valid Live Policy Path
        // Find Americo + Final Expense mapping
        const mappingRes = await client.query(`
            SELECT m.id, m.carrier_id, m.crm_product_type 
            FROM carrier_product_mappings m 
            JOIN carriers c ON c.id = m.carrier_id
            WHERE c.name = 'Americo' AND m.crm_product_type = 'FINAL_EXPENSE' LIMIT 1
        `);
        if(mappingRes.rows.length === 0) throw new Error("Could not find Americo + Final Expense live mapping.");
        const map = mappingRes.rows[0];

        // 1. Create client
        const clientInsert = await client.query(`
            INSERT INTO clients (id, user_id, first_name, last_name, state)
            VALUES (gen_random_uuid(), $1, 'Valid', 'Americo', 'TX') RETURNING id
        `, [agentId]);
        const clientId = clientInsert.rows[0].id;

        // 2. Create Policy (Draft first)
        const policyInsert = await client.query(`
            INSERT INTO policies (id, user_id, client_id, carrier_id, product_type, product_variant, status, annual_premium, face_amount)
            VALUES (gen_random_uuid(), $1, $2, $3, $4, 'STANDARD', 'DRAFT', 1000, 20000) RETURNING id
        `, [agentId, clientId, map.carrier_id, map.crm_product_type]);
        const policyId = policyInsert.rows[0].id;

        // 3. Move to IN_FORCE - this should trigger the engine if we require the engine, but the DB triggers or service layer does it.
        // Wait, the NextJS app uses an API route `/api/policies/[id]/status` which calls the engine.
        // We will call the API route over HTTP for perfect authenticity!
        console.log(`[x] Seeding complete. Attempting to call local API against production DB is tricky if the API expects Next context.`);
        
        await client.query('ROLLBACK');
    } catch(e) {
        await client.query('ROLLBACK');
        console.error(e);
    } finally {
        client.release();
        pool.end();
    }
}
verifyLive();
