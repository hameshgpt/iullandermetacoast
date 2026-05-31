import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { DialerCallSessionReconstructionService } from '@/lib/services/dialer-call-session-reconstruction.service';

export const dynamic = 'force-dynamic';
export const maxDuration = 120; // 2 minutes — large CSVs (8K+ rows) require session reconstruction + 6 DB queries

export async function POST(request: NextRequest) {
    try {
        const user = await requireUser();
        if (!['ADMIN', 'OPS'].includes(user.role)) {
            return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
        }

        const body = await request.json();
        const { filename, rows } = body;

        if (!Array.isArray(rows) || rows.length === 0) {
            return NextResponse.json({ ok: false, error: 'Rows array is required' }, { status: 400 });
        }

        const payloadSize = JSON.stringify(body).length;
        console.log(`[Call Report Preview] START | rows=${rows.length} file="${filename}" user=${user.id} payloadBytes=${payloadSize}`);

        // Normalize keys to standard typing format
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
        const preview = await DialerCallSessionReconstructionService.generatePreview(filename || 'call_report.csv', legs);
        const elapsed = ((Date.now() - t1) / 1000).toFixed(2);
        console.log(`[Call Report Preview] DONE | rows=${rows.length} sessions=${preview.estimated_sessions} qualified=${preview.qualified_calls} duration=${elapsed}s`);

        return NextResponse.json({ ok: true, data: preview });
    } catch (e: any) {
        console.error(`[Call Report Preview] ERROR | ${e.message}`);
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    }
}
