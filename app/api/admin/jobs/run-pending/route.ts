import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { JobQueueService } from '@/lib/services/job-queue.service';
import { processJob } from '@/lib/services/job-handlers.service';

export async function GET(req: Request) {
    // Vercel cron auth
    const authHeader = req.headers.get('authorization');
    const cronSecret = process.env.CRON_SECRET;

    if (!cronSecret) {
        return NextResponse.json({ error: 'CRON_SECRET not configured' }, { status: 500 });
    }

    if (authHeader !== `Bearer ${cronSecret}`) {
        return NextResponse.json({ error: 'Unauthorized cron request' }, { status: 401 });
    }

    // Process jobs (same logic as POST but with default limit)
    try {
        const claimed = await JobQueueService.claimJobs(10);
        const results = { processed: 0, succeeded: 0, failed: 0, errors: [] as string[] };

        for (const job of claimed) {
            try {
                const result = await processJob(job);
                await JobQueueService.markJobSucceeded(job.id, job._attempt_id, result);
                results.succeeded++;
            } catch (e: any) {
                console.error(`Cron job execution failed (Job ${job.id}):`, e);
                await JobQueueService.markJobFailed(job.id, job._attempt_id, e.message || 'Unknown error');
                results.failed++;
                results.errors.push(e.message);
            }
            results.processed++;
        }

        return NextResponse.json({ ok: true, ...results });
    } catch (e: any) {
        console.error('Cron Run Pending Jobs Error:', e);
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}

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
