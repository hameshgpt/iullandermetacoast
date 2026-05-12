import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { CaseCommandCenterService } from '@/lib/services/case-command-center.service';

export async function GET(req: Request, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (!user) return NextResponse.json({ ok: false, error: { message: 'Unauthorized natively' } }, { status: 401 });

        if (!['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'].includes(user.membership_role || '')) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden' } }, { status: 403 });
        }

        const caseDetail = await CaseCommandCenterService.getCaseDetailForUser(user, params.id);
        if (!caseDetail) return NextResponse.json({ ok: false, error: { message: 'Not found or forbidden' } }, { status: 404 });

        return NextResponse.json({ ok: true, data: caseDetail });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
