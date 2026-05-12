import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { CarrierIntakeService } from '@/lib/services/carrier-intake.service';
import { pool } from '@/lib/db/pool';

export async function GET(req: Request, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (!user) return NextResponse.json({ ok: false, error: { message: 'Unauthorized natively' } }, { status: 401 });

        const { rows: apps } = await pool.query(`SELECT organization_id FROM applications WHERE id = $1`, [params.id]);
        if (apps.length === 0) return NextResponse.json({ ok: false, error: { message: 'Application not found' } }, { status: 404 });
        
        const orgId = apps[0].organization_id;

        const isGlobalAdmin = ['ADMIN', 'OPS'].includes(user.role);
        const isOrgAgent = user.membership_role === 'ORG_AGENT';

        if (!isGlobalAdmin) {
            if (user.organization_id !== orgId) {
                return NextResponse.json({ ok: false, error: { message: 'Forbidden' } }, { status: 403 });
            }
            if (isOrgAgent) {
                const { rows: access } = await pool.query(`SELECT public.user_owns_entity('APPLICATION', $1, $2) as has_access`, [params.id, user.id]);
                if (!access[0].has_access) {
                    return NextResponse.json({ ok: false, error: { message: 'Forbidden: You do not have access to this case' } }, { status: 403 });
                }
            }
        }

        const requirements = await CarrierIntakeService.listCaseRequirements(params.id);
        return NextResponse.json({ ok: true, data: requirements });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}

export async function POST(req: Request, { params }: { params: { id: string } }) {
    // Manual requirement creation if needed. For now, mostly driven by events.
    try {
        const user = await requireUser();
        if (!user) return NextResponse.json({ ok: false, error: { message: 'Unauthorized natively' } }, { status: 401 });

        const isGlobalAdmin = ['ADMIN', 'OPS'].includes(user.role);
        const isOrgAdmin = ['ORG_OWNER', 'ORG_ADMIN'].includes(user.membership_role || '');

        if (!isGlobalAdmin && !isOrgAdmin) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden: Agents cannot manually create requirements' } }, { status: 403 });
        }

        const { rows: apps } = await pool.query(`SELECT organization_id FROM applications WHERE id = $1`, [params.id]);
        if (apps.length === 0) return NextResponse.json({ ok: false, error: { message: 'Application not found' } }, { status: 404 });
        
        if (!isGlobalAdmin && user.organization_id !== apps[0].organization_id) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden' } }, { status: 403 });
        }

        const body = await req.json();

        const { rows } = await pool.query(`
            INSERT INTO carrier_case_requirements (
                organization_id, application_id, requirement_type, title, description, status, requested_at, created_by_user_id
            ) VALUES ($1, $2, $3, $4, $5, 'OPEN', NOW(), $6)
            RETURNING *
        `, [apps[0].organization_id, params.id, body.requirementType, body.title, body.description || null, user.id]);

        await CarrierIntakeService.recomputeDerivedCarrierState(params.id);

        return NextResponse.json({ ok: true, data: rows[0] });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
