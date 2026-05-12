import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { CarrierIntakeService } from '@/lib/services/carrier-intake.service';
import { pool } from '@/lib/db/pool';

export async function GET(req: Request, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (!user) return NextResponse.json({ ok: false, error: { message: 'Unauthorized natively' } }, { status: 401 });

        const event = await CarrierIntakeService.getCarrierUpdateEventById(params.id);
        if (!event) return NextResponse.json({ ok: false, error: { message: 'Not found' } }, { status: 404 });

        const isGlobalAdmin = ['ADMIN', 'OPS'].includes(user.role);
        const isOrgAdminOrManager = ['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'].includes(user.membership_role || '');

        if (!isGlobalAdmin && !isOrgAdminOrManager) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden' } }, { status: 403 });
        }

        if (!isGlobalAdmin && event.organization_id !== user.organization_id) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden' } }, { status: 403 });
        }

        return NextResponse.json({ ok: true, data: event });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (!user) return NextResponse.json({ ok: false, error: { message: 'Unauthorized natively' } }, { status: 401 });

        const event = await CarrierIntakeService.getCarrierUpdateEventById(params.id);
        if (!event) return NextResponse.json({ ok: false, error: { message: 'Not found' } }, { status: 404 });

        const isGlobalAdmin = ['ADMIN', 'OPS'].includes(user.role);
        const isOrgAdmin = ['ORG_OWNER', 'ORG_ADMIN'].includes(user.membership_role || '');

        if (!isGlobalAdmin && !isOrgAdmin) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden' } }, { status: 403 });
        }
        if (!isGlobalAdmin && event.organization_id !== user.organization_id) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden' } }, { status: 403 });
        }

        if (event.applied_state !== 'PENDING') {
            return NextResponse.json({ ok: false, error: { message: 'Cannot edit applied or dismissed event' } }, { status: 400 });
        }

        const body = await req.json();
        
        // Limited edit
        const { rows } = await pool.query(`
            UPDATE carrier_update_events
            SET 
                summary = COALESCE($1, summary),
                details = COALESCE($2, details),
                raw_status_text = COALESCE($3, raw_status_text),
                source_reference = COALESCE($4, source_reference)
            WHERE id = $5 RETURNING *
        `, [body.summary, body.details, body.rawStatusText, body.sourceReference, params.id]);

        return NextResponse.json({ ok: true, data: rows[0] });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
