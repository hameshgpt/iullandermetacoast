import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { JobQueueService } from '@/lib/services/job-queue.service';
import { processJob } from '@/lib/services/job-handlers.service';

export async function POST(req: Request) {
    try {
        // Strict OPS/ADMIN or Cron auth required
        const user = await requireUser();
        if (!user || !['ADMIN', 'OPS'].includes(user.role)) return NextResponse.json({ ok: false, error: { message: 'Unauthorized natively' } }, { status: 401 });

        const { limit = 25 } = await req.json().catch(() => ({}));

        const claimed = await JobQueueService.claimJobs(limit);

        let examined = claimed.length;
        let succeeded = 0;
        let failed = 0;

        for (const job of claimed) {
            try {
                // Execute natively
                const result = await processJob(job);
                await JobQueueService.markJobSucceeded(job.id, job._attempt_id, result);
                succeeded++;
            } catch (err: any) {
                console.error(`Job execution failed naturally (Job ${job.id}):`, err);
                await JobQueueService.markJobFailed(job.id, job._attempt_id, err.message);
                failed++;
            }
        }

        const summary = { examined, claimed: examined, succeeded, failed };

        return NextResponse.json({
            ok: true,
            data: summary
        });

    } catch (error: any) {
        console.error('Run Pending Jobs Error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 500 });
    }
}
