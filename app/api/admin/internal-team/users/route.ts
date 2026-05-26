import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import bcrypt from 'bcryptjs';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden' } }, { status: 403 });
        }

        // Include both Meta Coast Financial (MASTER_AGENCY) and Meta Coast Direct (internal team)
        const META_COAST_DIRECT_ID = '8346c555-91c2-44f9-b5af-806d84be990a';
        const { rows: masterOrg } = await pool.query(`SELECT id FROM organizations WHERE org_type = 'MASTER_AGENCY' LIMIT 1`);
        const orgIds = Array.from(new Set([...(masterOrg[0] ? [masterOrg[0].id] : []), META_COAST_DIRECT_ID]));

        const dataQuery = `
            SELECT u.id, u.first_name, u.last_name, u.email, u.status, u.role, u.login_status,
                   om.membership_role, om.created_at as joined_at,
                   m.first_name as manager_first_name, m.last_name as manager_last_name,
                   o.name as org_name
            FROM users u
            JOIN organization_memberships om ON u.id = om.user_id AND om.is_primary = true
            LEFT JOIN users m ON om.reports_to_user_id = m.id
            LEFT JOIN organizations o ON o.id = om.organization_id
            WHERE om.organization_id = ANY($1::uuid[]) AND om.is_active = true
            AND (u.is_test_data IS NULL OR u.is_test_data = false)
            ORDER BY u.last_name ASC, u.first_name ASC
        `;

        const { rows } = await pool.query(dataQuery, [orgIds]);
        return NextResponse.json({ ok: true, data: { team: rows } });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    try {
        const admin = await requireUser();
        if (admin.role !== 'ADMIN' && admin.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Only Admins/Ops can manage internal team' } }, { status: 403 });
        }

        const body = await req.json();
        const { first_name, last_name, email, membership_role, reports_to_user_id } = body;

        if (!first_name || !last_name || !email || !membership_role) {
            return NextResponse.json({ ok: false, error: { message: 'Missing required fields' } }, { status: 400 });
        }

        if (membership_role !== 'ORG_MANAGER' && membership_role !== 'ORG_AGENT') {
            return NextResponse.json({ ok: false, error: { message: 'Invalid membership role' } }, { status: 400 });
        }

        const { rows: masterOrg } = await pool.query(`SELECT id FROM organizations WHERE org_type = 'MASTER_AGENCY' LIMIT 1`);
        if (!masterOrg[0]) throw new Error("Master Agency not found");
        const masterId = masterOrg[0].id;

        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            
            const { rows: existingUser } = await client.query('SELECT id, status, is_active FROM users WHERE email = $1', [email.toLowerCase()]);
            if (existingUser.length > 0) {
                await client.query('ROLLBACK');
                if (existingUser[0].is_active) {
                    return NextResponse.json({ ok: false, error: { message: 'An active user with this email already exists.', code: 'USER_ACTIVE_EXISTS' } }, { status: 409 });
                } else {
                    return NextResponse.json({ ok: false, error: { message: 'A disabled user with this email already exists. Reactivate this user?', code: 'USER_DISABLED_EXISTS' } }, { status: 409 });
                }
            }
            
            const defaultHash = await bcrypt.hash('temp_password', 10);
            
            // Map membership_role to user role
            const userRole = membership_role === 'ORG_MANAGER' ? 'MANAGER' : 'AGENT';

            const { rows: userRows } = await client.query(`
                INSERT INTO users (first_name, last_name, email, role, password_hash, status, is_active)
                VALUES ($1, $2, $3, $4, $5, 'ACTIVE', true)
                RETURNING id, first_name, last_name, email, role
            `, [first_name, last_name, email.toLowerCase(), userRole, defaultHash]);

            const newUser = userRows[0];

            await client.query(`
                INSERT INTO organization_memberships (organization_id, user_id, membership_role, reports_to_user_id, is_primary, is_active)
                VALUES ($1, $2, $3, $4, true, true)
            `, [masterId, newUser.id, membership_role, reports_to_user_id || null]);

            await client.query('COMMIT');
            return NextResponse.json({ ok: true, user: newUser });
        } catch (e: any) {
            await client.query('ROLLBACK');
            if (e.message.includes('duplicate key')) {
                return NextResponse.json({ ok: false, error: { message: 'Email already exists' } }, { status: 409 });
            }
            throw e;
        } finally {
            client.release();
        }
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
