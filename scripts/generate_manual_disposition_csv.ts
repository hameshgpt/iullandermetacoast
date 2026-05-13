import { Pool } from 'pg';
import * as fs from 'fs';
import * as path from 'path';

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

const CSV_FILE = path.join(process.cwd(), 'phase50_manual_account_disposition.csv');

async function run() {
    try {
        const rows: string[] = [];
        // Header
        rows.push(`table,id,email_or_name,role,membership_role,current_status,is_active,reason_flagged,disposition,action_taken,reviewed_by,reviewed_at`);

        const obviousTestPattern = /@test\.com|@phasetest\.com|@phasetestadmin\.com|@phasetestagent\.com|@example\.com|phase4|phase 4|\+test|temp_|user_ADMIN_|user_OPS_|testjob|test agency|test org/i;
        const ambiguousPattern = /test|pilot|sandbox|dummy/i;
        const realAdminPattern = /admin@metacoastfinancial\.com|alex@metacoastfinancial\.com|kevin@coastalelitefinancial\.com|jacob\.ferguson4310@gmail\.com/i;

        const classify = (table: string, identifier: string, role: string, isActive: boolean, status: string, membershipRole: string = '') => {
            let disposition = 'NEEDS_OWNER_REVIEW';
            let reason = 'Ambiguous';

            if (obviousTestPattern.test(identifier)) {
                if (table === 'users') disposition = 'SUSPEND_TEST_USER';
                if (table === 'organizations') disposition = 'DEACTIVATE_TEST_ORG';
                if (table === 'agency_invites') disposition = 'EXPIRE_TEST_INVITE';
                if (table === 'organization_memberships') disposition = 'DEACTIVATE_TEST_ORG';
                reason = 'Obvious Test Pattern';
            } else if (realAdminPattern.test(identifier)) {
                disposition = 'KEEP_REAL_USER';
                reason = 'Protected Real Account';
            } else if (!ambiguousPattern.test(identifier) && (role === 'ADMIN' || role === 'OPS')) {
                // If it's an admin/ops but not obvious test pattern, maybe it's real
                if (identifier.endsWith('@metacoastfinancial.com')) {
                    disposition = 'KEEP_REAL_USER';
                    reason = 'Meta Coast Internal Account';
                } else {
                    disposition = 'NEEDS_OWNER_REVIEW';
                    reason = 'Unrecognized Admin/Ops';
                }
            } else if (ambiguousPattern.test(identifier)) {
                disposition = 'NEEDS_OWNER_REVIEW';
                reason = 'Ambiguous Keyword';
            } else {
                // Not flagged at all? We shouldn't even list it unless it's Admin/Ops
                if (role !== 'ADMIN' && role !== 'OPS') return null;
                disposition = 'KEEP_REAL_USER';
                reason = 'Unflagged Real Account';
            }

            // Force NEEDS_OWNER_REVIEW if we aren't sure on Admin/Ops
            if ((role === 'ADMIN' || role === 'OPS') && disposition !== 'KEEP_REAL_USER' && disposition !== 'SUSPEND_TEST_USER') {
                disposition = 'NEEDS_OWNER_REVIEW';
            }

            return { disposition, reason };
        };

        // Users
        const users = await pool.query(`SELECT id, email, role, status, is_active FROM users`);
        for (const u of users.rows) {
            const classInfo = classify('users', u.email, u.role, u.is_active, u.status);
            if (classInfo || u.role === 'ADMIN' || u.role === 'OPS' || ambiguousPattern.test(u.email) || obviousTestPattern.test(u.email)) {
                const info = classInfo || classify('users', u.email, u.role, u.is_active, u.status) || { disposition: 'NEEDS_OWNER_REVIEW', reason: 'Fallback' };
                rows.push(`users,${u.id},${u.email},${u.role},,${u.status},${u.is_active},${info.reason},${info.disposition},PENDING,SYSTEM,${new Date().toISOString()}`);
            }
        }

        // Organizations
        const orgs = await pool.query(`SELECT id, name, is_active FROM organizations`);
        for (const o of orgs.rows) {
            if (ambiguousPattern.test(o.name) || obviousTestPattern.test(o.name)) {
                const classInfo = classify('organizations', o.name, '', o.is_active, o.is_active ? 'ACTIVE' : 'INACTIVE')!;
                rows.push(`organizations,${o.id},${o.name},,,${o.is_active ? 'ACTIVE' : 'INACTIVE'},${o.is_active},${classInfo.reason},${classInfo.disposition},PENDING,SYSTEM,${new Date().toISOString()}`);
            }
        }

        // Invites
        const invites = await pool.query(`SELECT id, email, status FROM agency_invites`);
        for (const i of invites.rows) {
            if (ambiguousPattern.test(i.email) || obviousTestPattern.test(i.email)) {
                const classInfo = classify('agency_invites', i.email, '', i.status === 'PENDING', i.status)!;
                rows.push(`agency_invites,${i.id},${i.email},,,${i.status},${i.status === 'PENDING'},${classInfo.reason},${classInfo.disposition},PENDING,SYSTEM,${new Date().toISOString()}`);
            }
        }

        fs.writeFileSync(CSV_FILE, rows.join('\n'));
        console.log(`Generated ${CSV_FILE} with ${rows.length - 1} flagged items.`);

    } catch (e) {
        console.error(e);
    } finally {
        pool.end();
    }
}

run();
