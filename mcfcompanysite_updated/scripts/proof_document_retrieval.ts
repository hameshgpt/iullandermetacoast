import { pool } from '../lib/db/pool';
import { SignJWT } from 'jose';
import bcrypt from 'bcryptjs';

async function generateToken(user: any) {
    const secret = new TextEncoder().encode(process.env.JWT_SECRET || 'test-secret');
    return new SignJWT({ sub: user.id, role: user.role, email: user.email })
        .setProtectedHeader({ alg: 'HS256' })
        .setIssuedAt()
        .setExpirationTime('2h')
        .sign(secret);
}

async function request(path: string, token?: string) {
    const headers: Record<string, string> = {
        'Content-Type': 'application/json'
    };
    if (token) {
        headers['Cookie'] = `auth-token=${token}`;
    }
    const res = await fetch(`http://localhost:3000${path}`, { headers });
    const text = await res.text();
    try {
        const json = JSON.parse(text);
        return { status: res.status, json };
    } catch {
       return { status: res.status, text };
    }
}

async function run() {
    console.log('--- Document Retrieval Implementation Proof ---');
    try {
        await pool.query('BEGIN');
        const passHash = await bcrypt.hash('Password123!', 10);
        
        // Setup Agent A
        const { rows: rowsA } = await pool.query(
            "INSERT INTO users (email, password_hash, first_name, last_name, role) VALUES ('agent.a.docs@example.com', $1, 'Agent', 'A', 'AGENT') RETURNING *",
            [passHash]
        );
        const agentA = rowsA[0];
        const tokenA = await generateToken(agentA);

        // Setup Agent B
        const { rows: rowsB } = await pool.query(
            "INSERT INTO users (email, password_hash, first_name, last_name, role) VALUES ('agent.b.docs@example.com', $1, 'Agent', 'B', 'AGENT') RETURNING *",
            [passHash]
        );
        const agentB = rowsB[0];
        const tokenB = await generateToken(agentB);

        // Setup Client assigned to Agent A
        const { rows: cRows } = await pool.query(
            "INSERT INTO clients (first_name, last_name, email, phone, assigned_agent_id) VALUES ('Target', 'Client', 'target.client@example.com', '555-0000', $1) RETURNING *",
            [agentA.id]
        );
        const client = cRows[0];

        // Setup Document attached to the Client
        const { rows: dRows } = await pool.query(
            "INSERT INTO documents (entity_type, entity_id, storage_key, filename, mime_type, file_size_bytes, uploaded_by_user_id) VALUES ('CLIENT', $1, 'documents/CLIENT/123/uuid-test.pdf', 'test.pdf', 'application/pdf', 1024, $2) RETURNING *",
            [client.id, agentA.id]
        );
        const document = dRows[0];

        console.log(`[+] Seeded Document ID ${document.id} belonging to Client assigned to Agent A.`);

        // Test 1: Agent A attempts retrieval
        console.log('\n[Test 1] Agent A requests presigned GET for their assigned client document...');
        const resA = await request(`/api/documents/${document.id}/presign`, tokenA);
        if (resA.status === 200 && resA.json.ok && resA.json.data.presignedUrl) {
            console.log(`  => SUCCESS: Authorized. URL generated: \n  ${resA.json.data.presignedUrl}`);
        } else {
            console.error('  => FAIL:', resA);
        }

        // Test 2: Agent B attempts retrieval
        console.log('\n[Test 2] Agent B requests presigned GET for Agent A s client document (Unauthorized)...');
        const resB = await request(`/api/documents/${document.id}/presign`, tokenB);
        if (resB.status === 403) {
            console.log(`  => SUCCESS: Blocked. Status 403. Message: ${resB.json.error?.message}`);
        } else {
            console.error('  => FAIL:', resB);
        }

        // Test 3: Unauthenticated attempts retrieval
        console.log('\n[Test 3] Outside attacker requests presigned GET (Unauthenticated)...');
        const resO = await request(`/api/documents/${document.id}/presign`);
        if (resO.status === 401) {
            console.log('  => SUCCESS: Blocked. Status 401.');
        } else {
            console.error('  => FAIL:', resO);
        }

    } catch (e: any) {
        console.error('Execution Error:', e.message);
    } finally {
        await pool.query('ROLLBACK');
        console.log('\n[+] Test complete. State rolled back.');
        process.exit(0);
    }
}
run();
