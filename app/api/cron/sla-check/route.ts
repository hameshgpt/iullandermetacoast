import { NextResponse } from 'next/server';
import { pool } from '@/lib/db/pool';
import { runGlobalSlaSweep } from '@/lib/services/sla.engine';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    // Vercel Cron protection based on standard VERCEL_CRON_SECRET
    const authHeader = request.headers.get('authorization');
    if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
        return NextResponse.json({ ok: false, error: { message: 'Unauthorized CRON execution', code: 'UNAUTHORIZED' } }, { status: 401 });
    }

    try {
        const results = await runGlobalSlaSweep();
        return NextResponse.json({ ok: true, data: { timestamp: new Date().toISOString(), ...results } });
    } catch (error: any) {
        console.error('SLA Engine Sweep Failed:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 500 });
    }
}
