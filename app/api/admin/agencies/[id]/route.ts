import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (!['ADMIN', 'OPS'].includes(user.role)) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden', code: 'FORBIDDEN' } }, { status: 403 });
        }

        const client = await pool.connect();
        try {
            const orgRes = await client.query('SELECT * FROM organizations WHERE id = $1', [params.id]);
            if (orgRes.rowCount === 0) {
                return NextResponse.json({ ok: false, error: { message: 'Organization not found' } }, { status: 404 });
            }

            const org = orgRes.rows[0];

            // Check agency comp schedule applied
            const contractsRes = await client.query('SELECT 1 FROM organization_contracts WHERE organization_id = $1 LIMIT 1', [params.id]);
            const scheduleApplied = contractsRes.rowCount !== null && contractsRes.rowCount > 0;

            // Check if agency owner invited (look for ORG_OWNER or ORG_ADMIN in agency_invites)
            const inviteRes = await client.query(`SELECT status, created_at as sent_at, accepted_at, email, first_name, last_name FROM agency_invites WHERE organization_id = $1 AND invited_role IN ('ORG_OWNER', 'ORG_ADMIN') ORDER BY created_at DESC LIMIT 1`, [params.id]);
            const ownerInvited = inviteRes.rowCount !== null && inviteRes.rowCount > 0;
            const ownerInviteDetails = ownerInvited ? inviteRes.rows[0] : null;

            // Check if owner accepted (active membership)
            const ownerRes = await client.query(`
                SELECT 1 FROM organization_memberships om
                JOIN users u ON u.id = om.user_id
                WHERE om.organization_id = $1 AND om.membership_role IN ('ORG_OWNER', 'ORG_ADMIN') AND om.is_active = true AND u.status = 'ACTIVE'
                LIMIT 1
            `, [params.id]);
            const ownerAccepted = ownerRes.rowCount !== null && ownerRes.rowCount > 0;

            // Check team members
            const teamRes = await client.query(`
                SELECT 1 FROM organization_memberships om
                JOIN users u ON u.id = om.user_id
                WHERE om.organization_id = $1 AND om.membership_role IN ('ORG_MANAGER', 'AGENT') AND om.is_active = true AND u.status = 'ACTIVE'
                LIMIT 1
            `, [params.id]);
            const teamCreated = teamRes.rowCount !== null && teamRes.rowCount > 0;

            // Check user comp configured
            const compRes = await client.query(`SELECT 1 FROM organization_user_comp_rules WHERE organization_id = $1 LIMIT 1`, [params.id]);
            const userCompConfigured = compRes.rowCount !== null && compRes.rowCount > 0;

            return NextResponse.json({
                ok: true,
                agency: org,
                checklist: {
                    profile_created: true,
                    schedule_applied: scheduleApplied,
                    owner_invited: ownerInvited,
                    owner_accepted: ownerAccepted,
                    team_created: teamCreated,
                    user_comp_configured: userCompConfigured,
                    ready_for_policy: scheduleApplied && (ownerInvited || ownerAccepted) && teamCreated && userCompConfigured
                },
                invite: ownerInviteDetails
            });
        } finally {
            client.release();
        }
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (!['ADMIN', 'OPS'].includes(user.role)) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden', code: 'FORBIDDEN' } }, { status: 403 });
        }

        const body = await request.json();
        const { is_active, name, legal_name, owner_user_id } = body;

        const updates: string[] = [];
        const values: any[] = [];
        let index = 1;

        if (is_active !== undefined) {
            updates.push(`is_active = $${index++}`);
            values.push(is_active);
        }
        if (name !== undefined) {
            updates.push(`name = $${index++}`);
            values.push(name);
        }
        if (legal_name !== undefined) {
            updates.push(`legal_name = $${index++}`);
            values.push(legal_name);
        }
        if (owner_user_id !== undefined) {
            updates.push(`owner_user_id = $${index++}`);
            values.push(owner_user_id);
        }

        if (updates.length === 0) {
            return NextResponse.json({ ok: false, error: { message: 'No fields to update' } }, { status: 400 });
        }

        updates.push(`updated_at = NOW()`);
        values.push(params.id);

        const client = await pool.connect();
        try {
            const { rows } = await client.query(`
                UPDATE organizations 
                SET ${updates.join(', ')} 
                WHERE id = $${index} 
                RETURNING *
            `, values);
            
            if (rows.length === 0) {
                return NextResponse.json({ ok: false, error: { message: 'Organization not found' } }, { status: 404 });
            }

            return NextResponse.json({ ok: true, agency: rows[0] });
        } finally {
            client.release();
        }
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
