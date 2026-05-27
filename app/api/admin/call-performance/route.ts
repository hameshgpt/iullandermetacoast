import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        if (!['ADMIN', 'OPS', 'MANAGER'].includes(user.role) && !user.membership_role) {
            return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
        }

        const { searchParams } = new URL(request.url);
        const period = searchParams.get('period') || 'all';
        const groupBy = searchParams.get('groupBy') || 'agent'; // agent, carrier, did, agency, company

        let dateClause = '';
        if (period === 'today') {
            dateClause = "AND call_date >= CURRENT_DATE";
        } else if (period === 'week') {
            dateClause = "AND call_date >= DATE_TRUNC('week', CURRENT_DATE)";
        } else if (period === 'month') {
            dateClause = "AND call_date >= DATE_TRUNC('month', CURRENT_DATE)";
        }

        // Pre-aggregate ISSUED applications by agent_id to avoid row inflation
        // when joining to call_facts (which can have many rows per agent).
        // Only ISSUED policies count toward CPA/deals/AP — CANCELLED are excluded.
        const agentBookCTE = `
            agent_book AS (
                SELECT agent_id,
                       COUNT(*)::int as deals,
                       COALESCE(SUM(annual_premium), 0)::float as ap
                FROM applications
                WHERE status = 'ISSUED'
                GROUP BY agent_id
            )
        `;

        // Global metrics rollup
        const summaryRes = await pool.query(`
            WITH ${agentBookCTE}
            SELECT 
                COALESCE(SUM(csa.allocated_spend), 0)::float as total_spend,
                COUNT(cf.id)::int as total_calls,
                COUNT(cf.id) FILTER (WHERE cf.is_unique_caller = true)::int as unique_callers,
                COUNT(cf.id) FILTER (WHERE cf.is_qualified_call = true)::int as qualified_calls,
                COUNT(cf.id) FILTER (WHERE cf.answered = true)::int as answered_calls,
                COUNT(cf.id) FILTER (WHERE cf.missed = true)::int as missed_calls,
                COALESCE(AVG(cf.duration_seconds), 0)::float as avg_duration,
                -- Deals/AP: sum the pre-aggregated agent_book for agents present in call_facts
                (SELECT COUNT(*) FROM applications WHERE status = 'ISSUED' AND agent_id IN (SELECT DISTINCT agent_id FROM call_facts WHERE agent_id IS NOT NULL))::int as total_sold_deals,
                (SELECT COALESCE(SUM(annual_premium), 0)::float FROM applications WHERE status = 'ISSUED' AND agent_id IN (SELECT DISTINCT agent_id FROM call_facts WHERE agent_id IS NOT NULL)) as total_written_premium
            FROM call_facts cf
            LEFT JOIN call_spend_allocations csa ON csa.call_fact_id = cf.id
            WHERE 1=1 ${dateClause}
        `);

        const summary = summaryRes.rows[0];
        summary.blended_cpa = summary.total_sold_deals > 0 ? summary.total_spend / summary.total_sold_deals : 0;
        summary.close_rate = summary.qualified_calls > 0 ? summary.total_sold_deals / summary.qualified_calls : 0;
        summary.avg_ap = summary.total_sold_deals > 0 ? summary.total_written_premium / summary.total_sold_deals : 0;

        let rows: any[] = [];

        if (groupBy === 'carrier') {
            const res = await pool.query(`
                WITH ${agentBookCTE}
                SELECT 
                    cf.carrier_id,
                    COALESCE(cf.carrier_name, 'Unmatched') as group_name,
                    COALESCE(SUM(csa.allocated_spend), 0)::float as spend,
                    COUNT(cf.id)::int as raw_calls,
                    COUNT(cf.id) FILTER (WHERE cf.is_unique_caller = true)::int as unique_calls,
                    COUNT(cf.id) FILTER (WHERE cf.is_qualified_call = true)::int as qualified_calls,
                    -- For carrier view, count ISSUED applications that share the same carrier_id
                    (SELECT COUNT(*) FROM applications WHERE status = 'ISSUED' AND carrier_id = cf.carrier_id)::int as deals,
                    (SELECT COALESCE(SUM(annual_premium), 0)::float FROM applications WHERE status = 'ISSUED' AND carrier_id = cf.carrier_id) as ap
                FROM call_facts cf
                LEFT JOIN call_spend_allocations csa ON csa.call_fact_id = cf.id
                WHERE 1=1 ${dateClause}
                GROUP BY cf.carrier_id, cf.carrier_name
                ORDER BY spend DESC
            `);
            rows = res.rows.map(r => ({
                ...r,
                avg_ap: r.deals > 0 ? r.ap / r.deals : 0,
                close_rate: r.qualified_calls > 0 ? r.deals / r.qualified_calls : 0,
                cpa: r.deals > 0 ? r.spend / r.deals : 0
            }));
        } else if (groupBy === 'did') {
            // Weighted attribution: each DID gets a proportional share of each agent's deals
            // based on what fraction of the agent's qualified calls came through that DID.
            // This ensures DID-level deals/AP sum exactly to the global summary totals.
            const res = await pool.query(`
                WITH agent_book AS (
                    SELECT agent_id,
                           COUNT(*)::int as deals,
                           COALESCE(SUM(annual_premium), 0)::float as ap
                    FROM applications
                    WHERE status = 'ISSUED'
                    GROUP BY agent_id
                ),
                agent_did_qualified AS (
                    SELECT agent_id, to_did_normalized,
                           COUNT(*) FILTER (WHERE is_qualified_call = true) as did_qualified,
                           SUM(COUNT(*) FILTER (WHERE is_qualified_call = true)) OVER (PARTITION BY agent_id) as agent_total_qualified
                    FROM call_facts
                    WHERE agent_id IS NOT NULL AND to_did_normalized IS NOT NULL
                    GROUP BY agent_id, to_did_normalized
                ),
                did_weighted_deals AS (
                    SELECT adq.to_did_normalized,
                           SUM(CASE WHEN adq.agent_total_qualified > 0
                               THEN ab.deals::float * adq.did_qualified::float / adq.agent_total_qualified::float
                               ELSE 0 END) as weighted_deals,
                           SUM(CASE WHEN adq.agent_total_qualified > 0
                               THEN ab.ap * adq.did_qualified::float / adq.agent_total_qualified::float
                               ELSE 0 END) as weighted_ap
                    FROM agent_did_qualified adq
                    JOIN agent_book ab ON ab.agent_id = adq.agent_id
                    GROUP BY adq.to_did_normalized
                )
                SELECT 
                    cf.to_did_normalized as group_name,
                    cf.carrier_name,
                    cf.did_label,
                    COALESCE(SUM(csa.allocated_spend), 0)::float as spend,
                    COUNT(cf.id)::int as raw_calls,
                    COUNT(cf.id) FILTER (WHERE cf.is_qualified_call = true)::int as qualified_calls,
                    COALESCE(dwd.weighted_deals, 0)::float as deals,
                    COALESCE(dwd.weighted_ap, 0)::float as ap
                FROM call_facts cf
                LEFT JOIN call_spend_allocations csa ON csa.call_fact_id = cf.id
                LEFT JOIN did_weighted_deals dwd ON dwd.to_did_normalized = cf.to_did_normalized
                WHERE 1=1 ${dateClause}
                GROUP BY cf.to_did_normalized, cf.carrier_name, cf.did_label, dwd.weighted_deals, dwd.weighted_ap
                ORDER BY spend DESC
            `);
            rows = res.rows.map(r => ({
                ...r,
                deals: Math.round(parseFloat(r.deals) * 10) / 10,  // Round to 1 decimal for weighted display
                ap: Math.round(parseFloat(r.ap) * 100) / 100,
                cpa: r.deals > 0 ? r.spend / r.deals : 0,
                close_rate: r.qualified_calls > 0 ? r.deals / r.qualified_calls : 0
            }));
        } else if (groupBy === 'agency') {
            const res = await pool.query(`
                WITH ${agentBookCTE}
                SELECT 
                    o.id as organization_id,
                    COALESCE(o.name, 'Meta Coast Financial (Direct)') as group_name,
                    COALESCE(SUM(csa.allocated_spend), 0)::float as spend,
                    COUNT(cf.id)::int as raw_calls,
                    COUNT(cf.id) FILTER (WHERE cf.is_qualified_call = true)::int as qualified_calls,
                    -- For agency view, sum agent_book for agents belonging to this org
                    COALESCE((SELECT SUM(ab.deals) FROM agent_book ab JOIN organization_memberships om ON om.user_id = ab.agent_id AND om.organization_id = o.id AND om.is_active = true), 0)::int as deals,
                    COALESCE((SELECT SUM(ab.ap) FROM agent_book ab JOIN organization_memberships om ON om.user_id = ab.agent_id AND om.organization_id = o.id AND om.is_active = true), 0)::float as ap
                FROM call_facts cf
                LEFT JOIN call_spend_allocations csa ON csa.call_fact_id = cf.id
                LEFT JOIN organizations o ON o.id = cf.organization_id
                WHERE 1=1 ${dateClause}
                GROUP BY o.id, o.name
                ORDER BY spend DESC
            `);
            rows = res.rows.map(r => ({
                ...r,
                cpa: r.deals > 0 ? r.spend / r.deals : 0,
                close_rate: r.qualified_calls > 0 ? r.deals / r.qualified_calls : 0
            }));
        } else {
            // Default to Agent view — join pre-aggregated agent_book by agent_id
            const res = await pool.query(`
                WITH ${agentBookCTE}
                SELECT 
                    cf.agent_id,
                    COALESCE(u.first_name || ' ' || u.last_name, cf.agent_name_raw, 'Unattributed') as group_name,
                    COALESCE(SUM(csa.allocated_spend), 0)::float as spend,
                    COUNT(cf.id)::int as raw_calls,
                    COUNT(cf.id) FILTER (WHERE cf.is_unique_caller = true)::int as unique_callers,
                    COUNT(cf.id) FILTER (WHERE cf.is_qualified_call = true)::int as qualified_calls,
                    COUNT(cf.id) FILTER (WHERE cf.answered = true)::int as answered_calls,
                    COUNT(cf.id) FILTER (WHERE cf.missed = true)::int as missed_calls,
                    COALESCE(AVG(cf.duration_seconds), 0)::float as avg_duration,
                    COALESCE(ab.deals, 0)::int as deals,
                    COALESCE(ab.ap, 0)::float as ap
                FROM call_facts cf
                LEFT JOIN call_spend_allocations csa ON csa.call_fact_id = cf.id
                LEFT JOIN users u ON u.id = cf.agent_id
                LEFT JOIN agent_book ab ON ab.agent_id = cf.agent_id
                WHERE 1=1 ${dateClause}
                GROUP BY cf.agent_id, u.first_name, u.last_name, cf.agent_name_raw, ab.deals, ab.ap
                ORDER BY spend DESC
            `);
            rows = res.rows.map(r => ({
                ...r,
                avg_ap: r.deals > 0 ? r.ap / r.deals : 0,
                close_rate: r.qualified_calls > 0 ? r.deals / r.qualified_calls : 0,
                cpa: r.deals > 0 ? r.spend / r.deals : 0,
                ap_per_qualified_call: r.qualified_calls > 0 ? r.ap / r.qualified_calls : 0
            }));
        }

        return NextResponse.json({ ok: true, data: { summary, rows } });
    } catch (e: any) {
        console.error('Call Performance Admin GET error:', e);
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    }
}
