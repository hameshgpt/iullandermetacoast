import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { CarrierIntakeService } from '@/lib/services/carrier-intake.service';

export async function POST(req: Request, { params }: { params: { id: string } }) {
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

        const applied = await CarrierIntakeService.applyCarrierUpdateEvent(params.id, user.id);
        return NextResponse.json({ ok: true, data: applied });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
