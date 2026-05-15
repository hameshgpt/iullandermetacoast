import { SignJWT } from 'jose';
import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });

async function encrypt(payload: any, secret: string) {
    const key = new TextEncoder().encode(secret);
    return await new SignJWT(payload).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('1d').sign(key);
}

async function test() {
    const dbUrl = process.env.POSTGRES_URL_NON_POOLING;
    const jwtSecret = process.env.JWT_SECRET;
    
    const pool = new Pool({ connectionString: dbUrl, ssl: true });
    
    const { rows: adminRows } = await pool.query(`SELECT id, session_version FROM users WHERE role='ADMIN' AND status='ACTIVE' AND password_hash IS NOT NULL LIMIT 1`);
    const adminId = adminRows[0]?.id;
    const adminToken = await encrypt({ sub: adminId, role: 'ADMIN', session_version: adminRows[0].session_version }, jwtSecret!);
    
    console.log('Session Version:', typeof adminRows[0].session_version, adminRows[0].session_version);
    
    const res = await fetch('https://www.metacoastfinancial.com/api/me', {
        headers: { Cookie: `app_session=${adminToken}` }
    });
    
    console.log('API Status:', res.status);
    console.log('API Response:', await res.json());
    await pool.end();
}

test().catch(console.error);
