import { NextRequest, NextResponse } from 'next/server';
import { BookValueIntelligenceService } from '@/lib/services/book-value-intelligence.service';
import { pool } from '@/lib/db/pool';

export async function GET(request: NextRequest) {
    const authHeader = request.headers.get('authorization');
    
    if (!process.env.CRON_SECRET || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    try {
        const client = await pool.connect();
        let nyDate: string;
        try {
            const dateRes = await client.query(`SELECT TO_CHAR((NOW() AT TIME ZONE 'America/New_York')::date, 'YYYY-MM-DD') as ny_date`);
            nyDate = dateRes.rows[0].ny_date;
        } finally {
            client.release();
        }

        await BookValueIntelligenceService.generateBookSnapshotsWithAudit({
            snapshotDate: nyDate,
            triggeredBy: 'CRON',
            triggeredByUserId: null
        });
        
        return NextResponse.json({ ok: true, snapshot_date: nyDate, status: 'completed' }, { status: 200 });
    } catch (error: any) {
        if (error.message?.includes('CONCURRENCY_LOCKED')) {
            return NextResponse.json(
                { ok: true, skipped: true, reason: 'already_running' },
                { status: 200 }
            );
        }
        console.error('Book Snapshot Cron Error:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
