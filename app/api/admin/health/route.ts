import { NextResponse } from 'next/server';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    const secret = process.env.CRON_SECRET || process.env.ADMIN_TOKEN;
    const url = new URL(request.url);
    
    // Prioritize Authorization Header to prevent URL secret exposure in logs
    const authHeader = request.headers.get('authorization');
    const headerToken = authHeader?.replace('Bearer ', '');
    const queryToken = url.searchParams.get('token');
    
    const token = headerToken || queryToken;

    if (!secret) {
        return new NextResponse('Server configuration error', { status: 500 });
    }

    if (token !== secret) {
        return new NextResponse('Unauthorized', { status: 401 });
    }

    try {
        const checks = await Promise.all([
            // 1. Compensation queue / NEEDS_REVIEW health
            pool.query(`SELECT count(*)::int as count FROM policy_commissions WHERE comp_status = 'NEEDS_REVIEW'`),
            // 2. Zero gross anomaly checks
            pool.query(`SELECT count(*)::int as count FROM policy_commissions WHERE comp_status = 'CALCULATED' AND (agency_gross_commission <= 0 OR agency_gross_commission IS NULL)`),
            // 3. Negative spread anomaly checks
            pool.query(`SELECT count(*)::int as count FROM policy_commissions WHERE comp_status = 'CALCULATED' AND agency_net_override_spread < 0`),
            // 4. Automation failure checks (system events)
            pool.query(`SELECT count(*)::int as count FROM system_events WHERE event_type LIKE '%FAIL%' OR event_type LIKE '%ERROR%' OR event_type = 'SLA_BREACHED'`),
            // 5. Notification delivery failure checks (stale unread over 7 days implies ignored or stuck)
            pool.query(`SELECT count(*)::int as count FROM system_notifications WHERE is_read = false AND created_at < NOW() - INTERVAL '7 days'`)
        ]);

        const needsReviewCount = checks[0].rows[0].count;
        const zeroGrossCount = checks[1].rows[0].count;
        const negativeSpreadCount = checks[2].rows[0].count;
        const automationFailures = checks[3].rows[0].count;
        const staleNotifications = checks[4].rows[0].count;

        const isHealthy = needsReviewCount < 50 && zeroGrossCount === 0 && negativeSpreadCount === 0 && automationFailures < 10;

        return NextResponse.json({
            ok: true,
            timestamp: new Date().toISOString(),
            status: isHealthy ? 'HEALTHY' : 'WARNING',
            components: {
                compensation_queue: {
                    status: needsReviewCount > 100 ? 'CRITICAL' : (needsReviewCount > 20 ? 'WARNING' : 'HEALTHY'),
                    needs_review_count: needsReviewCount
                },
                anomaly_detection: {
                    status: (zeroGrossCount > 0 || negativeSpreadCount > 0) ? 'CRITICAL' : 'HEALTHY',
                    zero_gross_commissions: zeroGrossCount,
                    negative_spread_anomalies: negativeSpreadCount
                },
                system_automation: {
                    status: automationFailures > 10 ? 'CRITICAL' : 'HEALTHY',
                    recent_failures_or_breaches: automationFailures
                },
                notifications: {
                    status: staleNotifications > 50 ? 'WARNING' : 'HEALTHY',
                    stale_undelivered_warnings: staleNotifications
                }
            }
        });

    } catch (error) {
        console.error('[/api/admin/health] Error grabbing DB stats:', error);
        return NextResponse.json({ ok: false, status: 'DOWN', error: 'Database observability query failed' }, { status: 500 });
    }
}
