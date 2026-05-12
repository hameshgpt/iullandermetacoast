import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { NextRequest } from 'next/server';
import { ExecutiveCommandCenterService } from '@/lib/services/executive-command-center.service';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') return NextResponse.json({ ok: false }, { status: 403 });
        const { searchParams } = new URL(request.url);
        const filters = Object.fromEntries(searchParams.entries());
        const data = await ExecutiveCommandCenterService.getProducerBenchmarks(user, filters, 'GLOBAL');
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        console.error(e);
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    }
}