import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        
        // Base parameter setup
        const params: any[] = [];
        let orgFilter = '';

        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            params.push(user.organization_id);
            orgFilter = `AND organization_id = $1`;
        }

        // Gather metrics: open count, overdue count, escalated count
        const query = `
            SELECT 
                COUNT(*) FILTER (WHERE status IN ('OPEN', 'IN_PROGRESS')) as open_count,
                COUNT(*) FILTER (WHERE status = 'OVERDUE') as overdue_count,
                COUNT(*) FILTER (WHERE status = 'ESCALATED') as escalated_count,
                AVG(EXTRACT(EPOCH FROM (NOW() - created_at))) FILTER (WHERE status IN ('OPEN', 'IN_PROGRESS', 'OVERDUE', 'ESCALATED')) as avg_age_seconds
            FROM tasks
            WHERE 1=1 ${orgFilter}
        `;

        const { rows } = await pool.query(query, params);
        const metrics = rows[0];

        // Format avg age into a readable string or return raw seconds
        const avgAgeHours = metrics.avg_age_seconds ? Math.round(metrics.avg_age_seconds / 3600) : 0;

        return NextResponse.json({ 
            ok: true, 
            data: {
                open_tasks: parseInt(metrics.open_count || '0', 10),
                overdue_tasks: parseInt(metrics.overdue_count || '0', 10),
                escalated_tasks: parseInt(metrics.escalated_count || '0', 10),
                avg_age_hours: avgAgeHours
            } 
        });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
