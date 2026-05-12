import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { JobQueueService } from '@/lib/services/job-queue.service';

export async function POST(req: Request, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (!user || !['ADMIN', 'OPS'].includes(user.role)) {
            return NextResponse.json({ ok: false, error: { message: 'Unauthorized organically' } }, { status: 401 });
        }

        const retried = await JobQueueService.retryJob(params.id, user.id);
        
        if (!retried) {
            return NextResponse.json({ ok: false, error: { message: 'Job not found or not in a retryable state.' } }, { status: 400 });
        }

        return NextResponse.json({ ok: true, data: retried });

    } catch (error: any) {
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 500 });
    }
}
