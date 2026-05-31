import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { DialerCallSessionReconstructionService } from '@/lib/services/dialer-call-session-reconstruction.service';

export const dynamic = 'force-dynamic';
export const maxDuration = 300; // 5 minutes — commit does session reconstruction + bulk inserts + spend allocation

export async function POST(request: NextRequest) {
    try {
        const user = await requireUser();
        if (!['ADMIN', 'OPS'].includes(user.role)) {
            return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
        }

        const body = await request.json();
        const { filename, sourceSystem, rows } = body;

        if (!Array.isArray(rows) || rows.length === 0) {
            return NextResponse.json({ ok: false, error: 'Rows array is required' }, { status: 400 });
        }

        const payloadSize = JSON.stringify(body).length;
        console.log(`[Call Report Commit] START | rows=${rows.length} file="${filename}" user=${user.id} payloadBytes=${payloadSize}`);

        // Normalize keys
        const legs = rows.map(r => ({
            call_type: r['Call Type'] || r.call_type || '',
            name: r['Name'] || r.name || '',
            time: r['Time'] || r.time || '',
            duration: parseFloat(r['Duration'] || r.duration || '0'),
            direction: r['Direction'] || r.direction || '',
            answered: r['Answered'] || r.answered || '',
            state: r['State'] || r.state || '',
            from: r['From'] || r.from || '',
            to: r['To'] || r.to || '',
            internal: r['Internal'] || r.internal || '',
            external: r['External'] || r.external || ''
        }));

        const t1 = Date.now();
        const result = await DialerCallSessionReconstructionService.commitImport(
            user.id,
            filename || 'call_report.csv',
            sourceSystem || 'Nextiva / Dialer',
            legs
        );
        const elapsed = ((Date.now() - t1) / 1000).toFixed(2);
        console.log(`[Call Report Commit] DONE | rows=${rows.length} batchId=${result.batchId} facts=${result.factCount} duration=${elapsed}s`);

        return NextResponse.json({ ok: true, data: result });
    } catch (e: any) {
        console.error(`[Call Report Commit] ERROR | ${e.message}`);
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    }
}
