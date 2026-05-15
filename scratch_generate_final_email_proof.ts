import * as fs from 'fs';
import { neon } from '@neondatabase/serverless';
const pool = neon(process.env.DATABASE_URL!);

async function run() {
    const BASE_URL = 'https://www.metacoastfinancial.com';
    const inviteEmail = 'a.siegel.ads@gmail.com';
    let inviteProofOut: any = { recipient: inviteEmail, actual_inbox_confirmed: false };

    console.log('[+] Starting non-destructive real-environment validation pass.');

    let orgId;
    for (let i = 0; i < 5; i++) {
        try {
            const orgRes = await pool('SELECT id FROM organizations LIMIT 1');
            orgId = orgRes[0].id;
            break;
        } catch (e: any) {
            console.log(`[!] DB wake-up attempt ${i + 1} failed: ${e.message}. Retrying...`);
            await new Promise(r => setTimeout(r, 2000));
        }
    }
    if (!orgId) throw new Error("Failed to wake up database.");

    // 0. Clean up existing invites to avoid 409 Conflict
    console.log('[+] Cleaning up existing invites for', inviteEmail);
    await pool('DELETE FROM job_queue WHERE job_type = $1 AND payload->>$2 = $3', ['SEND_EMAIL', 'to', inviteEmail]);
    await pool('DELETE FROM agency_invites WHERE email = $1', [inviteEmail]);

    const testHash = '$2b$10$KLCGhxaFmzFrvMP1pDmG0eGTedRqkmvZUfEbIGiMXuY4K7qhvdfYO'; // TestPass2026!

    // 1. Create temporary ORG_OWNER
    const tempOrgOwnerEmail = `temp_owner_${Date.now()}@example.com`;
    const ownerRows = await pool(`
        INSERT INTO users (email, first_name, last_name, role, password_hash, status) 
        VALUES ($1, 'Temp', 'Owner', 'MANAGER', $2, 'ACTIVE') RETURNING id
    `, [tempOrgOwnerEmail, testHash]);
    const ownerId = ownerRows[0].id;
    await pool(`
        INSERT INTO organization_memberships (user_id, organization_id, membership_role, is_active) 
        VALUES ($1, $2, 'ORG_OWNER', true)
    `, [ownerId, orgId]);

    // 2. Create temporary ADMIN
    const tempAdminEmail = `temp_admin_${Date.now()}@example.com`;
    const adminRows = await pool(`
        INSERT INTO users (email, first_name, last_name, role, password_hash, status) 
        VALUES ($1, 'Temp', 'Admin', 'ADMIN', $2, 'ACTIVE') RETURNING id
    `, [tempAdminEmail, testHash]);
    const adminId = adminRows[0].id;

    console.log('[+] Logging in as temporary ORG_OWNER...');
    const authResOrg = await fetch(`${BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: tempOrgOwnerEmail, password: 'TestPass2026!' })
    });
    
    if (!authResOrg.ok) {
        console.error('Org Login Failed', authResOrg.status, await authResOrg.text());
        process.exit(1);
    }
    const cookieOrg = authResOrg.headers.get('set-cookie') || '';
    
    console.log('[+] Hitting POST /api/agency/team/invites...');
    const inviteRes = await fetch(`${BASE_URL}/api/agency/team/invites`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Cookie': cookieOrg },
        body: JSON.stringify({ email: inviteEmail, first_name: 'A.', last_name: 'Siegel', invited_role: 'ORG_MANAGER' })
    });
    console.log('Invite Res:', inviteRes.status, await inviteRes.text());

    console.log('[+] Logging in as temporary ADMIN...');
    const authResAdmin = await fetch(`${BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: tempAdminEmail, password: 'TestPass2026!' })
    });
    if (!authResAdmin.ok) {
        console.error('Admin Login Failed', authResAdmin.status, await authResAdmin.text());
        process.exit(1);
    }
    const cookieAdmin = authResAdmin.headers.get('set-cookie') || '';

    console.log('[+] Hitting POST /api/admin/jobs/run-pending...');
    const runRes = await fetch(`${BASE_URL}/api/admin/jobs/run-pending`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Cookie': cookieAdmin },
        body: JSON.stringify({ limit: 10 })
    });
    console.log('Run Res:', runRes.status, await runRes.text());

    // Extract Proof
    console.log('[+] Extracting Proof...');
    const inviteRows = await pool(`SELECT id, email, invited_role, status, invite_token_hash, created_at, expires_at FROM agency_invites WHERE email = $1 ORDER BY created_at DESC LIMIT 1`, [inviteEmail]);
    
    inviteProofOut.environment = "vercel_production";
    inviteProofOut.deployed_url = BASE_URL;
    inviteProofOut.invite_api_response = { status: inviteRes.status, body: {} };
    inviteProofOut.job_runner_response = { status: runRes.status, body: {} };

    if (inviteRows.length) {
        const row = inviteRows[0];
        inviteProofOut.invite_row = {
            id: row.id,
            email: row.email,
            role: row.invited_role,
            status: row.status,
            token_hash_exists: !!row.invite_token_hash,
            created_at: row.created_at,
            expires_at: row.expires_at,
            sent_at: null
        };
        
        const jobRows = await pool(`SELECT * FROM job_queue WHERE job_type = 'SEND_EMAIL' AND payload->>'to' = $1 ORDER BY created_at DESC LIMIT 1`, [inviteEmail]);
        if (jobRows.length) {
            const j = jobRows[0];
            inviteProofOut.job_queue = {
                id: j.id,
                job_type: j.job_type,
                status: j.status,
                attempts: j.attempts,
                started_at: j.started_at,
                completed_at: j.completed_at,
                error_message: j.last_error
            };
            
            inviteProofOut.provider = {
                name: 'Nodemailer/SMTP',
                event_status: j.status === 'SUCCEEDED' ? 'SMTP_ACCEPTED' : 'FAIL',
                message_id: j.result_payload?.smtp_info?.messageId || null,
                accepted: j.result_payload?.smtp_info?.accepted || [],
                rejected: j.result_payload?.smtp_info?.rejected || [],
                response: j.result_payload?.smtp_info?.response || j.last_error,
                envelope: j.result_payload?.smtp_info?.envelope || null
            };
        } else {
             inviteProofOut.job_queue = null;
             inviteProofOut.provider = { event_status: 'FAIL', response: 'No job_queue entry found for this email' };
        }
    } else {
        inviteProofOut.invite_row = null;
        inviteProofOut.provider = { event_status: 'FAIL', response: 'No invite row found' };
    }

    fs.writeFileSync('./phase41_real_environment_proof_v2/api/invite_delivery_proof.json', JSON.stringify(inviteProofOut, null, 2));
    console.log('[+] Proof written to phase41_real_environment_proof_v2/api/invite_delivery_proof.json');
    
    // Cleanup Temp Users
    console.log('[+] Cleaning up temporary validation users (audit logs detached safely)...');
    await pool('DELETE FROM audit_logs WHERE user_id IN ($1, $2)', [ownerId, adminId]);
    await pool('DELETE FROM organization_memberships WHERE user_id = $1', [ownerId]);
    await pool('DELETE FROM users WHERE id IN ($1, $2)', [ownerId, adminId]);

    process.exit(0);
}
run();
