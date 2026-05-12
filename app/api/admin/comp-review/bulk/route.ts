import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { forceRecalculateCommissionService, dismissReviewItemService } from '@/lib/services/comp-review.service';

export async function POST(request: NextRequest) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden', code: 'FORBIDDEN' } }, { status: 403 });
        }

        const body = await request.json();
        const { commissionIds, action, note } = body;

        if (!Array.isArray(commissionIds) || !action || !note) {
            return NextResponse.json({ ok: false, error: { message: 'Invalid payload' } }, { status: 400 });
        }

        let successCount = 0;
        let failCount = 0;
        const summaries: { id: string, status: string, error?: string }[] = [];

        // Processing in chunks of 10 to avoid connection pool exhaustion
        const chunkSize = 10;
        for (let i = 0; i < commissionIds.length; i += chunkSize) {
            const chunk = commissionIds.slice(i, i + chunkSize);
            await Promise.all(chunk.map(async (id: string) => {
                try {
                    if (action === 'RECALCULATE') {
                        await forceRecalculateCommissionService(id, user.id, note);
                    } else if (action === 'DISMISS') {
                        await dismissReviewItemService(id, user.id, note);
                    }
                    successCount++;
                    summaries.push({ id, status: 'success' });
                } catch (err: any) {
                    console.error(`Bulk ${action} failed for ${id}:`, err);
                    failCount++;
                    summaries.push({ id, status: 'error', error: err.message });
                }
            }));
        }

        return NextResponse.json({ ok: true, data: { successCount, failCount, summaries } });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
