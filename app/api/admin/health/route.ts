import { NextResponse } from 'next/server';
import { sql } from '@/lib/db/vercel-mock';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    // Simple token protection based on the CRON_SECRET or a custom ADMIN_TOKEN
    const secret = process.env.CRON_SECRET || process.env.ADMIN_TOKEN;
    const url = new URL(request.url);
    const token = url.searchParams.get('token');

    if (secret && token !== secret) {
        return new NextResponse('Unauthorized', { status: 401 });
    }

    try {
        // 1. Group leads by status
        const statsQuery = await sql`
      SELECT status, count(*)::int as count 
      FROM leads 
      GROUP BY status
    `;

        // 2. Fetch recent failed leads for observability
        const failedQuery = await sql`
      SELECT id, email, phone, last_error, attempt_count, updated_at
      FROM leads
      WHERE status = 'failed'
      ORDER BY updated_at DESC
      LIMIT 100
    `;

        // 3. Fetch recently successful leads just to confirm activity
        const recentSentQuery = await sql`
      SELECT id, email, updated_at
      FROM leads
      WHERE status = 'sent'
      ORDER BY updated_at DESC
      LIMIT 10
    `;

        return NextResponse.json({
            ok: true,
            timestamp: new Date().toISOString(),
            summary: statsQuery.rows,
            recent_failures: failedQuery.rows,
            recent_successes: recentSentQuery.rows,
        });

    } catch (error) {
        console.error('[/api/admin/health] Error grabbing DB stats:', error);
        return NextResponse.json({ ok: false, error: 'Database observability query failed' }, { status: 500 });
    }
}
