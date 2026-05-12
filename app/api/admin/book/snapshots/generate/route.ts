import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { BookValueIntelligenceService } from '@/lib/services/book-value-intelligence.service';

export async function POST(request: Request) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        await BookValueIntelligenceService.generateBookSnapshotsWithAudit({
            triggeredBy: 'MANUAL',
            triggeredByUserId: user.id
        });
        return NextResponse.json({ success: true });
    } catch (error: any) {
        if (error.message?.includes('CONCURRENCY_LOCKED')) {
            return NextResponse.json({ error: 'Snapshot generation is already in progress' }, { status: 409 });
        }
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
