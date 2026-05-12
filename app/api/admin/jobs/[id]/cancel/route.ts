import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { JobQueueService } from '@/lib/services/job-queue.service';

export async function POST(req: Request, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (!user || !['ADMIN', 'OPS'].includes(user.role)) {
            return NextResponse.json({ ok: false, error: { message: 'Unauthorized natively' } }, { status: 401 });
        }

        const job = await JobQueueService.cancelJob(params.id, user.id);
        return NextResponse.json({ ok: true, data: job });
    } catch (error: any) {
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 500 });
    }
}
