import { NextResponse } from 'next/server';
import { pool } from '@/lib/db/pool';
import { requireUser } from '@/lib/auth/require-user';

export async function GET(req: Request, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (!user || !['ADMIN', 'OPS'].includes(user.role)) {
            return NextResponse.json({ ok: false, error: { message: 'Unauthorized natively' } }, { status: 401 });
        }

        const { rows: jobs } = await pool.query(`SELECT * FROM job_queue WHERE id = $1`, [params.id]);
        if (jobs.length === 0) return NextResponse.json({ ok: false, error: { message: 'Not Found' } }, { status: 404 });

        const { rows: attempts } = await pool.query(`SELECT * FROM job_attempts WHERE job_id = $1 ORDER BY attempt_number DESC`, [params.id]);

        return NextResponse.json({ 
            ok: true, 
            data: { ...jobs[0], history: attempts }
        });

    } catch (error: any) {
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 500 });
    }
}
