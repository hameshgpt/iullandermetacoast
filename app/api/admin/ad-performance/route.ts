import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import { AdPerformanceResponseDto, AdPerformanceRowDto } from '@/lib/validators/ad-performance';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        const { searchParams } = new URL(request.url);
        const dateFrom = searchParams.get('dateFrom');
        const dateTo = searchParams.get('dateTo');
        let agentId = searchParams.get('agentId');
        let organizationId = searchParams.get('organizationId');
        
        // Role-based scoping enforcement
        if (!['AGENT', 'MANAGER', 'ADMIN', 'OPS'].includes(user.role) && !user.membership_role) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden', code: 'FORBIDDEN' } }, { status: 403 });
        }

        if (user.role === 'AGENT' || user.membership_role === 'ORG_AGENT') {
            agentId = user.id;
            organizationId = user.organization_id || null;
        } else if (user.role === 'MANAGER' || user.membership_role === 'ORG_MANAGER' || user.membership_role === 'ORG_ADMIN' || user.membership_role === 'ORG_OWNER') {
            // ORG users are forcibly scoped to their own organization
            organizationId = user.organization_id || null;
        }
        
        // This query implements Option B: It calculates financial metrics dynamically via joins to the CRM production tables.
        // It aggregates agent_paid_media_facts and joins with the agent's total production within the identical window.
        // Final-credited-owner logic is implicitly enforced by joining to `applications.agent_id` or `policy_commissions.agent_id`.
        
        let dateClauseFacts = '';
        let dateClauseApps = '';
        let dateClauseComms = '';
        const values: any[] = [];
        
        if (dateFrom) {
            dateClauseFacts += ` AND attribution_date >= $${values.length + 1}`;
            dateClauseApps += ` AND submission_date >= $${values.length + 1}`;
            dateClauseComms += ` AND pc.created_at >= $${values.length + 1}`;
            values.push(dateFrom);
        }
        if (dateTo) {
            dateClauseFacts += ` AND attribution_date <= $${values.length + 1}`;
            dateClauseApps += ` AND submission_date <= $${values.length + 1}`;
            dateClauseComms += ` AND pc.created_at <= $${values.length + 1}`;
            values.push(dateTo);
        }

        // Period fallback
        if (!dateFrom && !dateTo) {
            const period = searchParams.get('period') || 'all';
            if (period === 'today') {
                dateClauseFacts += ` AND attribution_date >= current_date`;
                dateClauseApps += ` AND submission_date >= current_date`;
                dateClauseComms += ` AND pc.created_at >= current_date`;
            } else if (period === 'week') {
                dateClauseFacts += ` AND attribution_date >= date_trunc('week', current_date)`;
                dateClauseApps += ` AND submission_date >= date_trunc('week', current_date)`;
                dateClauseComms += ` AND pc.created_at >= date_trunc('week', current_date)`;
            } else if (period === 'month') {
                dateClauseFacts += ` AND attribution_date >= date_trunc('month', current_date)`;
                dateClauseApps += ` AND submission_date >= date_trunc('month', current_date)`;
                dateClauseComms += ` AND pc.created_at >= date_trunc('month', current_date)`;
            }
        }
        
        let agentClause = '';
        if (agentId) {
            agentClause += ` AND u.id = $${values.length + 1}`;
            values.push(agentId);
        }
        if (organizationId) {
            agentClause += ` AND u.organization_id = $${values.length + 1}`;
            values.push(organizationId);
        }

        const client = await pool.connect();
        
        try {
            const query = `
                WITH AgentFacts AS (
                    SELECT 
                        agent_id,
                        SUM(spend_attributed) as spend_attributed,
                        SUM(calls_attributed) as calls_attributed,
                        SUM(qualified_calls_attributed) as qualified_calls_attributed
                    FROM agent_paid_media_facts
                    WHERE 1=1 ${dateClauseFacts}
                    GROUP BY agent_id
                ),
                AgentProduction AS (
                    SELECT 
                        a.agent_id,
                        COUNT(a.id) as sold_deals_attributed,
                        SUM(a.annual_premium) as written_premium
                    FROM applications a
                    LEFT JOIN leads l on a.lead_source_id = l.id
                    WHERE a.status = 'APPROVED' AND (l.raw_source_data->>'utm_source' ILIKE '%google%' OR l.raw_source_data->>'utm_medium' IN ('cpc', 'paid'))
                      ${dateClauseApps.replace(/submission_date/g, 'a.submission_date')}
                    GROUP BY a.agent_id
                ),
                AgentCommissions AS (
                    SELECT 
                        pc.agent_id,
                        SUM(pc.paid_commission) as paid_commission,
                        SUM(pc.agency_net_override_spread) as net_margin
                    FROM policy_commissions pc
                    JOIN policies p ON p.id = pc.policy_id
                    JOIN applications a ON a.id = p.application_id
                    LEFT JOIN leads l on a.lead_source_id = l.id
                    WHERE (l.raw_source_data->>'utm_source' ILIKE '%google%' OR l.raw_source_data->>'utm_medium' IN ('cpc', 'paid'))
                      ${dateClauseComms}
                    GROUP BY pc.agent_id
                ),
                AllAgents AS (
                    SELECT agent_id FROM AgentFacts
                    UNION
                    SELECT agent_id FROM AgentProduction
                    UNION
                    SELECT agent_id FROM AgentCommissions
                )
                SELECT 
                    u.id as agent_id,
                    CASE 
                        WHEN u.id = '2808be69-6db1-45b2-b720-cc8dbbab2c70' THEN 'House'
                        ELSE u.first_name 
                    END as first_name,
                    CASE 
                        WHEN u.id = '2808be69-6db1-45b2-b720-cc8dbbab2c70' THEN 'Shared Paid Media'
                        ELSE u.last_name 
                    END as last_name,
                    COALESCE(af.spend_attributed, 0) as spend_attributed,
                    COALESCE(af.calls_attributed, 0) as calls_attributed,
                    COALESCE(af.qualified_calls_attributed, 0) as qualified_calls_attributed,
                    COALESCE(ap.sold_deals_attributed, 0) as sold_deals_attributed,
                    COALESCE(ap.written_premium, 0) as written_premium,
                    COALESCE(ac.paid_commission, 0) as paid_commission,
                    COALESCE(ac.net_margin, 0) as net_margin
                FROM AllAgents aa
                JOIN users u ON u.id = aa.agent_id
                LEFT JOIN AgentFacts af ON af.agent_id = aa.agent_id
                LEFT JOIN AgentProduction ap ON ap.agent_id = aa.agent_id
                LEFT JOIN AgentCommissions ac ON ac.agent_id = aa.agent_id
                WHERE 1=1 ${agentClause}
                ORDER BY spend_attributed DESC, written_premium DESC;
            `;

            const { rows } = await client.query(query, values);
            
            let total_spend = 0;
            let total_calls = 0;
            let total_qualified_calls = 0;
            let total_sold_deals = 0;
            let total_written_premium = 0;
            let total_paid_commission = 0;
            let total_net_margin = 0;

            const dtoRows: AdPerformanceRowDto[] = rows.map(r => {
                const spend = parseFloat(r.spend_attributed);
                const calls = parseInt(r.calls_attributed, 10);
                const q_calls = parseInt(r.qualified_calls_attributed, 10);
                const sold = parseInt(r.sold_deals_attributed, 10);
                const wp = parseFloat(r.written_premium);
                const paid = parseFloat(r.paid_commission);
                const margin = parseFloat(r.net_margin);

                total_spend += spend;
                total_calls += calls;
                total_qualified_calls += q_calls;
                total_sold_deals += sold;
                total_written_premium += wp;
                total_paid_commission += paid;
                total_net_margin += margin;

                return {
                    agent_id: r.agent_id,
                    first_name: r.first_name,
                    last_name: r.last_name,
                    spend_attributed: spend,
                    calls_attributed: calls,
                    qualified_calls_attributed: q_calls,
                    sold_deals_attributed: sold,
                    cpa: sold > 0 ? spend / sold : 0,
                    cost_per_qualified_call: q_calls > 0 ? spend / q_calls : 0,
                    written_premium: wp,
                    paid_commission: paid,
                    net_margin: margin,
                    margin_per_dollar_spent: spend > 0 ? margin / spend : 0
                };
            });

            const { rows: syncRows } = await client.query('SELECT MAX(created_at) as last_sync, MAX(attribution_date) as last_attr FROM agent_paid_media_facts');
            const lastSync = syncRows[0]?.last_sync ? new Date(syncRows[0].last_sync).toISOString() : new Date().toISOString();
            const lastAttr = syncRows[0]?.last_attr ? new Date(syncRows[0].last_attr).toISOString() : null;

            const responseDto: AdPerformanceResponseDto = {
                rows: dtoRows,
                summary: {
                    total_spend,
                    total_calls,
                    total_qualified_calls,
                    total_sold_deals,
                    blended_cpa: total_sold_deals > 0 ? total_spend / total_sold_deals : 0,
                    blended_cost_per_qualified_call: total_qualified_calls > 0 ? total_spend / total_qualified_calls : 0,
                    total_written_premium,
                    total_paid_commission,
                    total_net_margin,
                    blended_margin_per_dollar_spent: total_spend > 0 ? total_net_margin / total_spend : 0,
                    last_sync_time: lastSync,
                    latest_attribution_date: lastAttr || undefined
                }
            };

            return NextResponse.json({ ok: true, data: responseDto });

        } finally {
            client.release();
        }
    } catch (e: any) {
        console.error('Ad Performance endpoint error:', e);
        return NextResponse.json({ ok: false, error: { message: e.message, code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}
