import { NextResponse } from 'next/server';
import { pool } from '@/lib/db/pool';
import { requireUser } from '@/lib/auth/require-user';

export async function GET(req: Request) {
    try {
        const user = await requireUser();
        if (!user || !['ADMIN', 'OPS'].includes(user.role)) {
            return NextResponse.json({ ok: false, error: { message: 'Unauthorized organically' } }, { status: 401 });
        }

        const { searchParams } = new URL(req.url);
        const status = searchParams.get('status');
        const job_type = searchParams.get('job_type');
        const created_after = searchParams.get('created_after');
        const created_before = searchParams.get('created_before');
        const next_attempt_before = searchParams.get('next_attempt_before');
        const retry_heavy = searchParams.get('retry_heavy') === 'true';
        const worker_id = searchParams.get('worker_id');
        const limit = parseInt(searchParams.get('limit') || '50', 10);
        
        let query = `SELECT id, job_type, priority, status, attempts, max_attempts, next_attempt_at, created_at, finished_at, locked_at, locked_by, last_error FROM job_queue WHERE 1=1`;
        const params: any[] = [];

        if (status) {
            params.push(status);
            query += ` AND status = $${params.length}`;
        }
        
        if (job_type) {
            params.push(job_type);
            query += ` AND job_type = $${params.length}`;
        }

        if (created_after) {
            params.push(created_after);
            query += ` AND created_at >= $${params.length}::timestamp`;
        }

        if (created_before) {
            params.push(created_before);
            query += ` AND created_at <= $${params.length}::timestamp`;
        }

        if (next_attempt_before) {
            params.push(next_attempt_before);
            query += ` AND next_attempt_at <= $${params.length}::timestamp`;
        }

        if (retry_heavy) {
            query += ` AND attempts >= 2`;
        }

        if (worker_id) {
            params.push(worker_id);
            query += ` AND locked_by = $${params.length}`;
        }

        query += ` ORDER BY created_at DESC LIMIT $${params.length + 1}`;
        params.push(limit);

        const { rows } = await pool.query(query, params);

        // Fetch counts securely
        const { rows: counts } = await pool.query(`
            SELECT status, COUNT(*) as count 
            FROM job_queue 
            GROUP BY status
        `);

        const aggregations = counts.reduce((acc, row) => {
            acc[row.status] = parseInt(row.count, 10);
            return acc;
        }, {} as Record<string, number>);

        // Additional metrics
        const { rows: retryHeavyCount } = await pool.query(`SELECT COUNT(*) as count FROM job_queue WHERE attempts >= 2 AND status IN ('PENDING', 'RUNNING', 'FAILED')`);
        aggregations['RETRY_HEAVY'] = parseInt(retryHeavyCount[0].count, 10);

        const { rows: oldestPending } = await pool.query(`SELECT EXTRACT(EPOCH FROM (NOW() - created_at)) as age_seconds FROM job_queue WHERE status = 'PENDING' ORDER BY created_at ASC LIMIT 1`);
        aggregations['OLDEST_PENDING_AGE_SEC'] = oldestPending.length > 0 ? parseFloat(oldestPending[0].age_seconds) : 0;

        return NextResponse.json({ 
            ok: true, 
            data: rows,
            meta: { aggregations }
        });

    } catch (error: any) {
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 500 });
    }
}
