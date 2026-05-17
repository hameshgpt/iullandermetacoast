import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });
import { Pool } from 'pg';
import { SignJWT } from 'jose';

async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    const { rows: adminRows } = await pool.query(`SELECT id, session_version FROM users WHERE role='ADMIN' AND status='ACTIVE' LIMIT 1`);
    const jwtSecret = process.env.JWT_SECRET;
    const adminToken = await new SignJWT({ sub: adminRows[0].id, role: 'ADMIN', session_version: adminRows[0].session_version }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('1d').sign(new TextEncoder().encode(jwtSecret));
    
    const res = await fetch('http://localhost:3000/admin/users', {
        headers: { 'Cookie': `app_session=${adminToken}` }
    });
    const html = await res.text();
    console.log("admin/users status:", res.status);
    console.log("admin/users html length:", html.length);
    console.log(html.substring(0, 300));
    await pool.end();
}
run();
