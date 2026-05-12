import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        const body = await request.json();
        const applicationId = params.id;
        
        const { rows: cases } = await pool.query(`SELECT organization_id, agent_id FROM applications WHERE id = $1`, [applicationId]);
        if (cases.length === 0) return NextResponse.json({ ok: false, error: { message: 'Case not found' } }, { status: 404 });
        
        // Permissions check: Owners, Admins, Managers, Agents within org can attach evidence/notes
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            if (!['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER', 'ORG_AGENT'].includes(user.membership_role as string)) {
                return NextResponse.json({ ok: false, error: { message: 'Forbidden' } }, { status: 403 });
            }
            if (cases[0].organization_id !== user.organization_id) {
                return NextResponse.json({ ok: false, error: { message: 'Cross-organization modification denied.' } }, { status: 403 });
            }
            if (user.membership_role === 'ORG_AGENT' && cases[0].agent_id !== user.id) {
                return NextResponse.json({ ok: false, error: { message: 'Agents can only attach to their own cases.' } }, { status: 403 });
            }
        }

        const { file_url, file_name, file_type, attachment_kind, policy_commission_id } = body;

        if (!file_url || !file_name) {
            return NextResponse.json({ ok: false, error: { message: 'Missing required fields' } }, { status: 400 });
        }

        const { rows } = await pool.query(`
            INSERT INTO application_attachments (application_id, policy_commission_id, uploaded_by, file_url, file_name, file_type, attachment_kind)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING id, created_at
        `, [applicationId, policy_commission_id || null, user.id, file_url, file_name, file_type || 'UNKNOWN', attachment_kind || 'EVIDENCE']);

        return NextResponse.json({ ok: true, data: rows[0] });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
