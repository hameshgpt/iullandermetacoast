import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import { emitSystemEvent } from '@/lib/services/event.service';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
    try {
        const admin = await requireUser();
        if (admin.role !== 'ADMIN' && admin.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Only Admins/Ops can reactivate internal team' } }, { status: 403 });
        }

        const body = await req.json();
        const { email, membership_role, reports_to_user_id } = body;

        if (!email || !membership_role) {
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
            if (existingUser.length === 0) {
                await client.query('ROLLBACK');
                return NextResponse.json({ ok: false, error: { message: 'User not found' } }, { status: 404 });
            }
            
            const user = existingUser[0];
            if (user.is_active) {
                await client.query('ROLLBACK');
                return NextResponse.json({ ok: false, error: { message: 'User is already active', code: 'USER_ACTIVE_EXISTS' } }, { status: 409 });
            }

            // Reactivate user (increment session version)
            await client.query(`
                UPDATE users 
                SET status = 'ACTIVE', is_active = true, session_version = session_version + 1 
                WHERE id = $1
            `, [user.id]);

            // Upsert organization membership
            const { rows: existingMembership } = await client.query(`
                SELECT id FROM organization_memberships 
                WHERE user_id = $1 AND organization_id = $2
            `, [user.id, masterId]);

            if (existingMembership.length > 0) {
                await client.query(`
                    UPDATE organization_memberships 
                    SET is_active = true, membership_role = $1, reports_to_user_id = $2, is_primary = true
                    WHERE id = $3
                `, [membership_role, reports_to_user_id || null, existingMembership[0].id]);
            } else {
                await client.query(`
                    INSERT INTO organization_memberships (organization_id, user_id, membership_role, reports_to_user_id, is_primary, is_active)
                    VALUES ($1, $2, $3, $4, true, true)
                `, [masterId, user.id, membership_role, reports_to_user_id || null]);
            }

            await emitSystemEvent({
                event_type: 'USER_REACTIVATED',
                entity_type: 'USER',
                entity_id: user.id,
                user_id: admin.id
            }, client);

            await client.query('COMMIT');
            return NextResponse.json({ ok: true, user: { ...user, is_active: true, status: 'ACTIVE' } });
        } catch (e: any) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
