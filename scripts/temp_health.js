require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.POSTGRES_URL + '?sslmode=require' });

async function checkHealth() {
    try {
        const checks = await Promise.all([
            pool.query(`SELECT count(*)::int as count FROM policy_commissions WHERE comp_status = 'NEEDS_REVIEW'`),
            pool.query(`SELECT count(*)::int as count FROM policy_commissions WHERE comp_status = 'CALCULATED' AND (agency_gross_commission <= 0 OR agency_gross_commission IS NULL)`),
            pool.query(`SELECT count(*)::int as count FROM policy_commissions WHERE comp_status = 'CALCULATED' AND agency_net_override_spread < 0`),
            pool.query(`SELECT count(*)::int as count FROM system_events WHERE event_type LIKE '%FAIL%' OR event_type LIKE '%ERROR%' OR event_type = 'SLA_BREACHED'`),
            pool.query(`SELECT count(*)::int as count FROM system_notifications WHERE is_read = false AND created_at < NOW() - INTERVAL '7 days'`)
        ]);

        const needsReviewCount = checks[0].rows[0].count;
        const zeroGrossCount = checks[1].rows[0].count;
        const negativeSpreadCount = checks[2].rows[0].count;
        const automationFailures = checks[3].rows[0].count;
        const staleNotifications = checks[4].rows[0].count;

        const isHealthy = needsReviewCount < 50 && zeroGrossCount === 0 && negativeSpreadCount === 0 && automationFailures < 10;

        const response = {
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
        };
        console.log(JSON.stringify(response, null, 2));
    } catch(e) {
        console.error(e);
    } finally {
        pool.end();
    }
}

checkHealth();
