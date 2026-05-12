import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { PersistencyService } from '@/lib/services/persistency.service';

export async function GET(request: Request, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        const userRoleStr = (user.role || '').toUpperCase();
        if (!['ADMIN', 'OPS'].includes(userRoleStr)) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }
        const data = await PersistencyService.getPolicyPersistencyDetail(user, params.id);
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: e.status || 500 });
    }
}
export async function POST(request: Request) {
    try {
        const user = await requireUser();
        const userRoleStr = (user.role || '').toUpperCase();
        if (!['ADMIN', 'OPS'].includes(userRoleStr)) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }
        const payload = await request.json();
        const result = await PersistencyService.recordPolicyStatusTransition(user, payload);
        return NextResponse.json(result);
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: e.status || 500 });
    }
}