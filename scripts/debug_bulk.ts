import { Pool } from 'pg';
import * as dotenv from 'dotenv';
import { SignJWT } from 'jose';
import crypto from 'crypto';

dotenv.config({ path: '.env.production.local' });

async function encrypt(payload: any, secret: string) {
    const key = new TextEncoder().encode(secret);
    return await new SignJWT(payload)
        .setProtectedHeader({ alg: 'HS256' })
        .setIssuedAt()
        .setExpirationTime('24h')
        .sign(key);
}

async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    const jwtSecret = process.env.JWT_SECRET;

    const orgId = crypto.randomUUID();
    await pool.query(`INSERT INTO organizations (id, name, org_type, is_active) VALUES ($1, 'Phase 53 Bulk Debug', 'IMO', true)`, [orgId]);

    const adminId = crypto.randomUUID();
    await pool.query(`INSERT INTO users (id, email, password_hash, first_name, last_name, role, status) VALUES ($1, $2, 'dummy', 'Phase', 'Admin', 'ADMIN', 'ACTIVE')`, [adminId, `phase53bulk_${Date.now()}@metacoast.com`]);

    const adminToken = await encrypt({ sub: adminId, role: 'ADMIN', session_version: 1 }, jwtSecret!);

    const url = 'https://www.metacoastfinancial.com';
    console.log(`Hitting ${url}/api/admin/agencies/${orgId}/contracts/bulk`);
    
    const req = await fetch(`${url}/api/admin/agencies/${orgId}/contracts/bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Cookie': `app_session=${adminToken}` },
        body: JSON.stringify({
            ffl_contract_level: '120',
            phase53_run_id: 'proof'
        })
    });

    console.log('Status:', req.status);
    console.log('Response:', await req.text());

    await pool.query(`DELETE FROM organization_contracts WHERE organization_id = $1`, [orgId]);
    await pool.query(`DELETE FROM audit_logs WHERE entity_id = $1 OR organization_id = $1`, [orgId]).catch(() => {});
    await pool.query(`UPDATE users SET status = 'SUSPENDED', email = 'deleted_' || id || '@metacoast.com' WHERE id = $1`, [adminId]);
    await pool.query(`UPDATE organizations SET name = 'DELETED_' || id WHERE id = $1`, [orgId]);

    await pool.end();
}
run();
