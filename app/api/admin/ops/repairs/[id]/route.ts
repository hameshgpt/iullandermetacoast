import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ExceptionOpsService } from '@/lib/services/exception-ops.service';
import { ApiErrorResponse } from '@/lib/validators/shared';

export async function GET(request: Request, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        const data = await ExceptionOpsService.getRepairActionDetail(user, params.id);
        if (!data) return NextResponse.json({ ok: false, error: 'Not found' }, { status: 404 });
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        if (e instanceof ApiErrorResponse) {
            return NextResponse.json({ ok: false, error: e.message, code: e.code }, { status: e.status });
        }
        return NextResponse.json({ ok: false, error: e.message || 'Internal error' }, { status: e.message.includes('Forbidden') ? 403 : 500 });
    }
}
