import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });
import { SignJWT } from 'jose';
import { Pool } from 'pg';

async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    const { rows: adminRows } = await pool.query(`SELECT id, session_version FROM users WHERE role='ADMIN' AND status='ACTIVE' LIMIT 1`);
    const adminId = adminRows[0].id;
    const adminToken = await new SignJWT({ sub: adminId, role: 'ADMIN', session_version: adminRows[0].session_version }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('1d').sign(new TextEncoder().encode(process.env.JWT_SECRET));
    
    const res = await fetch("https://www.metacoastfinancial.com/api/admin/agencies/11111111-1111-1111-1111-111111111111", {
        headers: { Cookie: `app_session=${adminToken}` }
    });
    console.log(await res.text());
    await pool.end();
}
run().catch(console.error);
