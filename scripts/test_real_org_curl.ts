import { Pool } from 'pg';
import { SignJWT } from 'jose';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });

async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    
    // Get Admin User
    const { rows: adminRows } = await pool.query(`SELECT id, session_version FROM users WHERE role='ADMIN' AND status='ACTIVE' AND password_hash IS NOT NULL LIMIT 1`);
    const adminId = adminRows[0].id;
    const adminToken = await new SignJWT({ sub: adminId, role: 'ADMIN', session_version: adminRows[0].session_version })
        .setProtectedHeader({ alg: 'HS256' })
        .setIssuedAt().setExpirationTime('1d')
        .sign(new TextEncoder().encode(process.env.JWT_SECRET));
        
    const orgId = '11111111-1111-1111-1111-111111111111';
    
    const fetchRes = await fetch(`https://www.metacoastfinancial.com/admin/agencies/${orgId}/contracts`, {
        headers: { Cookie: `app_session=${adminToken}` }
    });
    
    const html = await fetchRes.text();
    const bodyMatch = html.match(/<body[^>]*>(.*?)<\/body>/si);
    if (bodyMatch) {
        console.log('--- BODY ---');
        console.log(bodyMatch[1].replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '').substring(0, 2000));
        console.log('--- END BODY ---');
    }
    await pool.end();
}
run().catch(console.error);
