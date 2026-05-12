import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
    const client = await pool.connect();
    try {
        const user = await requireUser();
        const body = await request.json();
        const applicationId = params.id;
        
        const { rows: cases } = await client.query(`SELECT status, organization_id FROM applications WHERE id = $1`, [applicationId]);
        if (cases.length === 0) return NextResponse.json({ ok: false, error: { message: 'Case not found' } }, { status: 404 });
        
        const caseRecord = cases[0];

        // Permissions check
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            if (user.membership_role !== 'ORG_OWNER' && user.membership_role !== 'ORG_ADMIN') {
                return NextResponse.json({ ok: false, error: { message: 'Forbidden. Only Admins can modify case statuses.' } }, { status: 403 });
            }
            if (caseRecord.organization_id !== user.organization_id) {
                return NextResponse.json({ ok: false, error: { message: 'Cross-organization modification denied.' } }, { status: 403 });
            }
        }

        if (!body.status) {
            return NextResponse.json({ ok: false, error: { message: 'Missing status' } }, { status: 400 });
        }

        await client.query('BEGIN');

        await client.query(`UPDATE applications SET status = $1, updated_at = NOW() WHERE id = $2`, [body.status, applicationId]);

        // Audit Trail
        await client.query(`
            INSERT INTO system_events (actor_user_id, event_type, entity_type, entity_id, payload, created_at)
            VALUES ($1, 'MANUAL_STATUS_UPDATE', 'APPLICATION', $2, $3, NOW())
        `, [
            user.id, 
            applicationId, 
            { 
                old_status: caseRecord.status, 
                new_status: body.status, 
                note: body.note || '',
                organization_id: caseRecord.organization_id 
            }
        ]);

        await client.query('COMMIT');
        return NextResponse.json({ ok: true });
    } catch (e: any) {
        await client.query('ROLLBACK');
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    } finally {
        client.release();
    }
}
