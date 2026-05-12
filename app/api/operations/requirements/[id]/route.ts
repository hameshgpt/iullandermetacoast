import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { CarrierIntakeService } from '@/lib/services/carrier-intake.service';
import { pool } from '@/lib/db/pool';

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (!user) return NextResponse.json({ ok: false, error: { message: 'Unauthorized natively' } }, { status: 401 });

        const isGlobalAdmin = ['ADMIN', 'OPS'].includes(user.role);
        const isOrgAdmin = ['ORG_OWNER', 'ORG_ADMIN'].includes(user.membership_role || '');

        // Enforce RBAC
        if (!isGlobalAdmin && !isOrgAdmin) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden: Agents/Managers cannot manually update requirements' } }, { status: 403 });
        }

        const { rows } = await pool.query(`SELECT organization_id FROM carrier_case_requirements WHERE id = $1`, [params.id]);
        if (rows.length === 0) return NextResponse.json({ ok: false, error: { message: 'Not found' } }, { status: 404 });

        if (!isGlobalAdmin && user.organization_id !== rows[0].organization_id) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden' } }, { status: 403 });
        }

        const body = await req.json();
        const updated = await CarrierIntakeService.updateRequirementStatus(params.id, body.status, user.id);
        
        return NextResponse.json({ ok: true, data: updated });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
