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

        // Global metrics rollup
        const summaryRes = await pool.query(`
            SELECT 
                COALESCE(SUM(csa.allocated_spend), 0)::float as total_spend,
                COUNT(cf.id)::int as total_calls,
                COUNT(cf.id) FILTER (WHERE cf.is_unique_caller = true)::int as unique_callers,
                COUNT(cf.id) FILTER (WHERE cf.is_qualified_call = true)::int as qualified_calls,
                COUNT(cf.id) FILTER (WHERE cf.answered = true)::int as answered_calls,
                COUNT(cf.id) FILTER (WHERE cf.missed = true)::int as missed_calls,
                COALESCE(AVG(cf.duration_seconds), 0)::float as avg_duration,
                COUNT(DISTINCT a.id)::int as total_sold_deals,
                COALESCE(SUM(a.annual_premium), 0)::float as total_written_premium
            FROM call_facts cf
            LEFT JOIN call_spend_allocations csa ON csa.call_fact_id = cf.id
            LEFT JOIN leads l ON l.phone_normalized = cf.from_phone_normalized
            LEFT JOIN applications a ON a.lead_source_id = l.id AND a.agent_id = cf.agent_id AND a.status IN ('SUBMITTED', 'APPROVED')
            WHERE 1=1 ${dateClause}
        `);

        const summary = summaryRes.rows[0];
        summary.blended_cpa = summary.total_sold_deals > 0 ? summary.total_spend / summary.total_sold_deals : 0;
        summary.close_rate = summary.qualified_calls > 0 ? summary.total_sold_deals / summary.qualified_calls : 0;
        summary.avg_ap = summary.total_sold_deals > 0 ? summary.total_written_premium / summary.total_sold_deals : 0;

        let rows: any[] = [];

        if (groupBy === 'carrier') {
            const res = await pool.query(`
                SELECT 
                    cf.carrier_id,
                    COALESCE(cf.carrier_name, 'Unmatched') as group_name,
                    COALESCE(SUM(csa.allocated_spend), 0)::float as spend,
                    COUNT(cf.id)::int as raw_calls,
                    COUNT(cf.id) FILTER (WHERE cf.is_unique_caller = true)::int as unique_calls,
                    COUNT(cf.id) FILTER (WHERE cf.is_qualified_call = true)::int as qualified_calls,
                    COUNT(DISTINCT a.id)::int as deals,
                    COALESCE(SUM(a.annual_premium), 0)::float as ap
                FROM call_facts cf
                LEFT JOIN call_spend_allocations csa ON csa.call_fact_id = cf.id
                LEFT JOIN leads l ON l.phone_normalized = cf.from_phone_normalized
                LEFT JOIN applications a ON a.lead_source_id = l.id AND a.agent_id = cf.agent_id AND a.status IN ('SUBMITTED', 'APPROVED')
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
            const res = await pool.query(`
                SELECT 
                    cf.to_did_normalized as group_name,
                    cf.carrier_name,
                    cf.did_label,
                    COALESCE(SUM(csa.allocated_spend), 0)::float as spend,
                    COUNT(cf.id)::int as raw_calls,
                    COUNT(cf.id) FILTER (WHERE cf.is_qualified_call = true)::int as qualified_calls,
                    COUNT(DISTINCT a.id)::int as deals,
                    COALESCE(SUM(a.annual_premium), 0)::float as ap
                FROM call_facts cf
                LEFT JOIN call_spend_allocations csa ON csa.call_fact_id = cf.id
                LEFT JOIN leads l ON l.phone_normalized = cf.from_phone_normalized
                LEFT JOIN applications a ON a.lead_source_id = l.id AND a.agent_id = cf.agent_id AND a.status IN ('SUBMITTED', 'APPROVED')
                WHERE 1=1 ${dateClause}
                GROUP BY cf.to_did_normalized, cf.carrier_name, cf.did_label
                ORDER BY spend DESC
            `);
            rows = res.rows.map(r => ({
                ...r,
                cpa: r.deals > 0 ? r.spend / r.deals : 0,
                close_rate: r.qualified_calls > 0 ? r.deals / r.qualified_calls : 0
            }));
        } else if (groupBy === 'agency') {
            const res = await pool.query(`
                SELECT 
                    o.id as organization_id,
                    COALESCE(o.name, 'Meta Coast Financial (Direct)') as group_name,
                    COALESCE(SUM(csa.allocated_spend), 0)::float as spend,
                    COUNT(cf.id)::int as raw_calls,
                    COUNT(cf.id) FILTER (WHERE cf.is_qualified_call = true)::int as qualified_calls,
                    COUNT(DISTINCT a.id)::int as deals,
                    COALESCE(SUM(a.annual_premium), 0)::float as ap
                FROM call_facts cf
                LEFT JOIN call_spend_allocations csa ON csa.call_fact_id = cf.id
                LEFT JOIN organizations o ON o.id = cf.organization_id
                LEFT JOIN leads l ON l.phone_normalized = cf.from_phone_normalized
                LEFT JOIN applications a ON a.lead_source_id = l.id AND a.agent_id = cf.agent_id AND a.status IN ('SUBMITTED', 'APPROVED')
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
            // Default to Agent view
            const res = await pool.query(`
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
                    COUNT(DISTINCT a.id)::int as deals,
                    COALESCE(SUM(a.annual_premium), 0)::float as ap
                FROM call_facts cf
                LEFT JOIN call_spend_allocations csa ON csa.call_fact_id = cf.id
                LEFT JOIN users u ON u.id = cf.agent_id
                LEFT JOIN leads l ON l.phone_normalized = cf.from_phone_normalized
                LEFT JOIN applications a ON a.lead_source_id = l.id AND a.agent_id = cf.agent_id AND a.status IN ('SUBMITTED', 'APPROVED')
                WHERE 1=1 ${dateClause}
                GROUP BY cf.agent_id, u.first_name, u.last_name, cf.agent_name_raw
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
