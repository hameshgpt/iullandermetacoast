import { NextResponse } from 'next/server';
import { runGlobalSlaSweep } from '@/lib/services/sla.engine';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    const secret = process.env.VERCEL_CRON_SECRET;
    if (!secret) {
        return new NextResponse('Server configuration error', { status: 500 });
    }

    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
        return new NextResponse('Unauthorized', { status: 401 });
    }

    const token = authHeader.slice(7).trim();

    if (token !== secret) {
        return new NextResponse('Unauthorized', { status: 401 });
    }

    try {
        const results = await runGlobalSlaSweep();
        return NextResponse.json({ ok: true, data: { timestamp: new Date().toISOString(), ...results } });
    } catch (error: any) {
        console.error('SLA Engine Sweep Failed:', error);
        return NextResponse.json({ ok: false, error: { message: 'An unexpected server error occurred', code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}
