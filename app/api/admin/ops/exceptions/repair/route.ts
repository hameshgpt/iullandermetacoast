import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ExceptionOpsService } from '@/lib/services/exception-ops.service';
import { ApiErrorResponse } from '@/lib/validators/shared';

export async function POST(request: Request) {
    try {
        const user = await requireUser();
        const payload = await request.json();

        const data = await ExceptionOpsService.runRepairAction(user, payload);
        return NextResponse.json(data);
    } catch (e: any) {
        if (e instanceof ApiErrorResponse) {
            return NextResponse.json({ ok: false, error: e.message, code: e.code }, { status: e.status });
        }
        return NextResponse.json({ ok: false, error: e.message || 'Internal error' }, { status: e.message.includes('Forbidden') ? 403 : 500 });
    }
}
