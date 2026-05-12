import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { CarrierIntakeService } from '@/lib/services/carrier-intake.service';

export async function GET(req: Request) {
    try {
        const user = await requireUser();
        if (!user) return NextResponse.json({ ok: false, error: { message: 'Unauthorized natively' } }, { status: 401 });

        const { searchParams } = new URL(req.url);
        const applicationId = searchParams.get('application_id') || undefined;
        const appliedState = searchParams.get('applied_state') || undefined;

        const isGlobalAdmin = ['ADMIN', 'OPS'].includes(user.role);
        const isOrgAdminOrManager = ['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'].includes(user.membership_role || '');
        
        let organizationId = undefined;

        if (isGlobalAdmin) {
            // Can see all orgs, but can filter
            organizationId = searchParams.get('organization_id') || undefined;
        } else if (isOrgAdminOrManager) {
            organizationId = user.organization_id;
        } else {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden: Agents cannot access global intake queue' } }, { status: 403 });
        }

        const events = await CarrierIntakeService.listCarrierUpdateEvents({
            organizationId,
            applicationId,
            appliedState
        });

        return NextResponse.json({ ok: true, data: events });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const user = await requireUser();
        if (!user) return NextResponse.json({ ok: false, error: { message: 'Unauthorized natively' } }, { status: 401 });

        const body = await req.json();

        const isGlobalAdmin = ['ADMIN', 'OPS'].includes(user.role);
        const isOrgAdmin = ['ORG_OWNER', 'ORG_ADMIN'].includes(user.membership_role || '');

        if (!isGlobalAdmin && !isOrgAdmin) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden' } }, { status: 403 });
        }

        // Validate cross-org pollution
        if (!isGlobalAdmin && body.organizationId !== user.organization_id) {
            return NextResponse.json({ ok: false, error: { message: 'Cannot create event for another organization' } }, { status: 403 });
        }

        const event = await CarrierIntakeService.createCarrierUpdateEvent(body, user.id);
        return NextResponse.json({ ok: true, data: event });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
