import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        
        // Ensure user has primary organization scoping
        if (!user.organization_id) {
            return NextResponse.json({ ok: false, error: 'User has no primary organization' }, { status: 403 });
        }

        const { searchParams } = new URL(request.url);
        const period = searchParams.get('period') || 'all';
        const groupBy = searchParams.get('groupBy') || 'agent'; // agent, carrier, did
        let agentId = searchParams.get('agentId');

        // Enforce Agent-only scoping
        if (user.role === 'AGENT' || user.membership_role === 'ORG_AGENT') {
            agentId = user.id;
        }

        let dateClause = '';
        if (period === 'today') {
            dateClause = "AND cf.call_date >= CURRENT_DATE";
        } else if (period === 'week') {
            dateClause = "AND cf.call_date >= DATE_TRUNC('week', CURRENT_DATE)";
        } else if (period === 'month') {
            dateClause = "AND cf.call_date >= DATE_TRUNC('month', CURRENT_DATE)";
        }

        let agentFilter = '';
        const params: any[] = [user.organization_id];
        if (agentId) {
            agentFilter = `AND cf.agent_id = $${params.length + 1}`;
            params.push(agentId);
        }

        // Pre-aggregate ISSUED applications by agent_id, scoped to org
        const agentBookCTE = `
            agent_book AS (
                SELECT agent_id,
                       COUNT(*)::int as deals,
                       COALESCE(SUM(annual_premium), 0)::float as ap
                FROM applications
                WHERE status = 'ISSUED' AND organization_id = $1
                GROUP BY agent_id
            )
        `;

        // Global metrics rollup scoped strictly to user's organization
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
                (SELECT COALESCE(SUM(ab.deals), 0)::int FROM agent_book ab WHERE ab.agent_id IN (SELECT DISTINCT agent_id FROM call_facts WHERE agent_id IS NOT NULL AND organization_id = $1)) as total_sold_deals,
                (SELECT COALESCE(SUM(ab.ap), 0)::float FROM agent_book ab WHERE ab.agent_id IN (SELECT DISTINCT agent_id FROM call_facts WHERE agent_id IS NOT NULL AND organization_id = $1)) as total_written_premium
            FROM call_facts cf
            LEFT JOIN call_spend_allocations csa ON csa.call_fact_id = cf.id AND csa.organization_id = cf.organization_id
            WHERE cf.organization_id = $1 ${dateClause} ${agentFilter}
        `, params);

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
                    (SELECT COUNT(*) FROM applications WHERE status = 'ISSUED' AND carrier_id = cf.carrier_id AND organization_id = $1)::int as deals,
                    (SELECT COALESCE(SUM(annual_premium), 0)::float FROM applications WHERE status = 'ISSUED' AND carrier_id = cf.carrier_id AND organization_id = $1) as ap
                FROM call_facts cf
                LEFT JOIN call_spend_allocations csa ON csa.call_fact_id = cf.id AND csa.organization_id = cf.organization_id
                WHERE cf.organization_id = $1 ${dateClause} ${agentFilter}
                GROUP BY cf.carrier_id, cf.carrier_name
                ORDER BY spend DESC
            `, params);
            rows = res.rows.map(r => ({
                ...r,
                avg_ap: r.deals > 0 ? r.ap / r.deals : 0,
                close_rate: r.qualified_calls > 0 ? r.deals / r.qualified_calls : 0,
                cpa: r.deals > 0 ? r.spend / r.deals : 0
            }));
        } else if (groupBy === 'did') {
            const res = await pool.query(`
                SELECT 
                    cf.to_did_normalized as group_name,
                    cf.carrier_name,
                    cf.did_label,
                    COALESCE(SUM(csa.allocated_spend), 0)::float as spend,
                    COUNT(cf.id)::int as raw_calls,
                    COUNT(cf.id) FILTER (WHERE cf.is_qualified_call = true)::int as qualified_calls,
                    0::int as deals,
                    0::float as ap
                FROM call_facts cf
                LEFT JOIN call_spend_allocations csa ON csa.call_fact_id = cf.id AND csa.organization_id = cf.organization_id
                WHERE cf.organization_id = $1 ${dateClause} ${agentFilter}
                GROUP BY cf.to_did_normalized, cf.carrier_name, cf.did_label
                ORDER BY spend DESC
            `, params);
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
                LEFT JOIN call_spend_allocations csa ON csa.call_fact_id = cf.id AND csa.organization_id = cf.organization_id
                LEFT JOIN users u ON u.id = cf.agent_id
                LEFT JOIN agent_book ab ON ab.agent_id = cf.agent_id
                WHERE cf.organization_id = $1 ${dateClause} ${agentFilter}
                GROUP BY cf.agent_id, u.first_name, u.last_name, cf.agent_name_raw, ab.deals, ab.ap
                ORDER BY spend DESC
            `, params);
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
        console.error('Call Performance Agency GET error:', e);
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    }
}
