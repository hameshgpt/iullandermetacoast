import { NextRequest, NextResponse } from 'next/server';
import { ExceptionOpsService } from '@/lib/services/exception-ops.service';
import { requireUser } from '@/lib/auth/require-user';

export async function GET(req: NextRequest) {
    try {
        const user = await requireUser();
        if (!['ADMIN', 'OPS'].includes(user.role)) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);
        const type = searchParams.get('type');
        const id = searchParams.get('id');

        if (!type || !id) {
            return NextResponse.json({ error: 'Missing type or id' }, { status: 400 });
        }

        const detail = await ExceptionOpsService.getExceptionDetail(user, type, id);
        
        if (!detail) {
            return NextResponse.json({ error: 'Exception not found' }, { status: 404 });
        }

        return NextResponse.json({ ok: true, data: detail });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: e.status || 500 });
    }
}
