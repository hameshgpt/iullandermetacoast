import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        const { searchParams } = new URL(request.url);
        const dateFrom = searchParams.get('dateFrom');
        const dateTo = searchParams.get('dateTo');
        let agentId = searchParams.get('agentId');
        let organizationId = searchParams.get('organizationId');
        const groupBy = searchParams.get('groupBy') || 'agent'; // company, organization, agent, campaign, date
        
        // Role-based scoping enforcement
        if (!['AGENT', 'MANAGER', 'ADMIN', 'OPS'].includes(user.role) && !user.membership_role) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden', code: 'FORBIDDEN' } }, { status: 403 });
        }

        if (user.role === 'AGENT' || user.membership_role === 'ORG_AGENT') {
            agentId = user.id;
            organizationId = user.organization_id || null;
        } else if (user.role === 'MANAGER' || user.membership_role === 'ORG_MANAGER' || user.membership_role === 'ORG_ADMIN' || user.membership_role === 'ORG_OWNER') {
            organizationId = user.organization_id || null;
        }
        
        let dateClauseFacts = '';
        let dateClauseApps = '';
        let dateClauseComms = '';
        let dateClauseLedger = '';
        const values: any[] = [];
        
        if (dateFrom) {
            dateClauseFacts += ` AND attribution_date >= $${values.length + 1}`;
            dateClauseApps += ` AND submission_date >= $${values.length + 1}`;
            dateClauseComms += ` AND pc.created_at >= $${values.length + 1}`;
            dateClauseLedger += ` AND cle.created_at >= $${values.length + 1}`;
            values.push(dateFrom);
        }
        if (dateTo) {
            dateClauseFacts += ` AND attribution_date <= $${values.length + 1}`;
            dateClauseApps += ` AND submission_date <= $${values.length + 1}`;
            dateClauseComms += ` AND pc.created_at <= $${values.length + 1}`;
            dateClauseLedger += ` AND cle.created_at <= $${values.length + 1}`;
            values.push(dateTo);
        }

        if (!dateFrom && !dateTo) {
            const period = searchParams.get('period') || 'all';
            if (period === 'today') {
                dateClauseFacts += ` AND attribution_date >= current_date`;
                dateClauseApps += ` AND submission_date >= current_date`;
                dateClauseComms += ` AND pc.created_at >= current_date`;
                dateClauseLedger += ` AND cle.created_at >= current_date`;
            } else if (period === 'week') {
                dateClauseFacts += ` AND attribution_date >= date_trunc('week', current_date)`;
                dateClauseApps += ` AND submission_date >= date_trunc('week', current_date)`;
                dateClauseComms += ` AND pc.created_at >= date_trunc('week', current_date)`;
                dateClauseLedger += ` AND cle.created_at >= date_trunc('week', current_date)`;
            } else if (period === 'month') {
                dateClauseFacts += ` AND attribution_date >= date_trunc('month', current_date)`;
                dateClauseApps += ` AND submission_date >= date_trunc('month', current_date)`;
                dateClauseComms += ` AND pc.created_at >= date_trunc('month', current_date)`;
                dateClauseLedger += ` AND cle.created_at >= date_trunc('month', current_date)`;
            }
        }
        
        let filterClauseFacts = '';
        let filterClauseApps = '';
        let filterClauseComms = '';
        let filterClauseLedger = '';
        
        if (agentId) {
            filterClauseFacts += ` AND agent_id = $${values.length + 1}`;
            filterClauseApps += ` AND a.agent_id = $${values.length + 1}`;
            filterClauseComms += ` AND pc.agent_id = $${values.length + 1}`;
            filterClauseLedger += ` AND cle.payee_user_id = $${values.length + 1}`;
            values.push(agentId);
        }
        if (organizationId) {
            filterClauseFacts += ` AND organization_id = $${values.length + 1}`;
            filterClauseApps += ` AND a.organization_id = $${values.length + 1}`;
            filterClauseComms += ` AND pc.organization_id = $${values.length + 1}`;
            filterClauseLedger += ` AND cle.organization_id = $${values.length + 1}`;
            values.push(organizationId);
        }

        const client = await pool.connect();
        
        try {
            let selectGroupFacts = '';
            let selectGroupApps = '';
            let selectGroupComms = '';
            let selectGroupLedger = '';
            
            if (groupBy === 'company') {
                selectGroupFacts = "'Company' as group_id, 'Meta Coast Financial' as group_name";
                selectGroupApps = "'Company' as group_id, 'Meta Coast Financial' as group_name";
                selectGroupComms = "'Company' as group_id, 'Meta Coast Financial' as group_name";
                selectGroupLedger = "'Company' as group_id, 'Meta Coast Financial' as group_name";
            } else if (groupBy === 'organization') {
                selectGroupFacts = "COALESCE(organization_id::text, 'Unassigned') as group_id, COALESCE(organization_id::text, 'Unassigned') as group_name";
                selectGroupApps = "COALESCE(a.organization_id::text, 'Unassigned') as group_id, COALESCE(a.organization_id::text, 'Unassigned') as group_name";
                selectGroupComms = "COALESCE(pc.organization_id::text, 'Unassigned') as group_id, COALESCE(pc.organization_id::text, 'Unassigned') as group_name";
                selectGroupLedger = "COALESCE(cle.organization_id::text, 'Unassigned') as group_id, COALESCE(cle.organization_id::text, 'Unassigned') as group_name";
            } else if (groupBy === 'campaign') {
                selectGroupFacts = "campaign_id as group_id, campaign_name as group_name";
                selectGroupApps = "COALESCE(l.raw_source_data->>'utm_campaign', 'Organic') as group_id, COALESCE(l.raw_source_data->>'utm_campaign', 'Organic') as group_name";
                selectGroupComms = "COALESCE(l.raw_source_data->>'utm_campaign', 'Organic') as group_id, COALESCE(l.raw_source_data->>'utm_campaign', 'Organic') as group_name";
                selectGroupLedger = "'N/A' as group_id, 'Ledger does not track campaign directly' as group_name";
            } else if (groupBy === 'date') {
                selectGroupFacts = "attribution_date::text as group_id, attribution_date::text as group_name";
                selectGroupApps = "a.submission_date::text as group_id, a.submission_date::text as group_name";
                selectGroupComms = "pc.created_at::date::text as group_id, pc.created_at::date::text as group_name";
                selectGroupLedger = "cle.created_at::date::text as group_id, cle.created_at::date::text as group_name";
            } else {
                // default to agent
                selectGroupFacts = "agent_id::text as group_id, agent_id::text as group_name";
                selectGroupApps = "a.agent_id::text as group_id, a.agent_id::text as group_name";
                selectGroupComms = "pc.agent_id::text as group_id, pc.agent_id::text as group_name";
                selectGroupLedger = "cle.payee_user_id::text as group_id, cle.payee_user_id::text as group_name";
            }

            const query = `
                WITH Facts AS (
                    SELECT 
                        ${selectGroupFacts},
                        SUM(spend_attributed) as spend_attributed,
                        SUM(calls_attributed) as calls_attributed,
                        SUM(qualified_calls_attributed) as qualified_calls_attributed
                    FROM agent_paid_media_facts
                    WHERE 1=1 AND id NOT IN (SELECT id FROM spend_allocations WHERE allocation_basis = 'UNALLOCATED') ${dateClauseFacts} ${filterClauseFacts}
                    GROUP BY 1, 2
                ),
                Apps AS (
                    SELECT 
                        ${selectGroupApps},
                        COUNT(a.id) FILTER (WHERE a.status IN ('SUBMITTED', 'APPROVED')) as policies_submitted,
                        SUM(a.annual_premium) FILTER (WHERE a.status IN ('SUBMITTED', 'APPROVED')) as ap_submitted,
                        COUNT(p.id) FILTER (WHERE p.status = 'ACTIVE') as policies_issued,
                        SUM(p.annual_premium) FILTER (WHERE p.status = 'ACTIVE') as ap_issued
                    FROM applications a
                    LEFT JOIN leads l on a.lead_source_id = l.id
                    LEFT JOIN policies p on p.application_id = a.id
                    WHERE 1=1 ${dateClauseApps.replace(/submission_date/g, 'a.submission_date')} ${filterClauseApps}
                    GROUP BY 1, 2
                ),
                Comms AS (
                    SELECT 
                        ${selectGroupComms},
                        COUNT(DISTINCT pc.policy_id) as policies_paid,
                        SUM(p.annual_premium) as ap_paid,
                        SUM(pc.paid_commission) as gross_commission,
                        SUM(pc.agency_net_override_spread) as house_spread
                    FROM policy_commissions pc
                    JOIN policies p ON p.id = pc.policy_id
                    JOIN applications a ON a.id = p.application_id
                    LEFT JOIN leads l on a.lead_source_id = l.id
                    WHERE 1=1 ${dateClauseComms} ${filterClauseComms}
                    GROUP BY 1, 2
                ),
                Ledger AS (
                    SELECT 
                        ${selectGroupLedger},
                        SUM(cle.amount) FILTER (WHERE cle.entry_type = 'CHARGEBACK_DEBIT') as chargeback_debits,
                        SUM(cle.amount) FILTER (WHERE cle.entry_type = 'RECOVERY_CREDIT') as recovery_credits
                    FROM commission_ledger_entries cle
                    WHERE 1=1 ${dateClauseLedger} ${filterClauseLedger}
                    GROUP BY 1, 2
                ),
                AllGroups AS (
                    SELECT group_id, group_name FROM Facts
                    UNION
                    SELECT group_id, group_name FROM Apps
                    UNION
                    SELECT group_id, group_name FROM Comms
                    UNION
                    SELECT group_id, group_name FROM Ledger WHERE group_id != 'N/A'
                )
                SELECT 
                    ag.group_id,
                    ag.group_name,
                    COALESCE(f.spend_attributed, 0) as spend_attributed,
                    COALESCE(f.calls_attributed, 0) as calls_attributed,
                    COALESCE(f.qualified_calls_attributed, 0) as qualified_calls_attributed,
                    COALESCE(a.policies_submitted, 0) as policies_submitted,
                    COALESCE(a.ap_submitted, 0) as ap_submitted,
                    COALESCE(a.policies_issued, 0) as policies_issued,
                    COALESCE(a.ap_issued, 0) as ap_issued,
                    COALESCE(c.policies_paid, 0) as policies_paid,
                    COALESCE(c.ap_paid, 0) as ap_paid,
                    COALESCE(c.gross_commission, 0) as gross_commission,
                    COALESCE(c.house_spread, 0) as house_spread,
                    COALESCE(l.chargeback_debits, 0) as chargeback_debits,
                    COALESCE(l.recovery_credits, 0) as recovery_credits
                FROM AllGroups ag
                LEFT JOIN Facts f ON f.group_id IS NOT DISTINCT FROM ag.group_id
                LEFT JOIN Apps a ON a.group_id IS NOT DISTINCT FROM ag.group_id
                LEFT JOIN Comms c ON c.group_id IS NOT DISTINCT FROM ag.group_id
                LEFT JOIN Ledger l ON l.group_id IS NOT DISTINCT FROM ag.group_id
                ORDER BY spend_attributed DESC, ap_submitted DESC;
            `;

            const { rows } = await client.query(query, values);
            
            let total_spend = 0;
            let total_calls = 0;
            let total_qualified_calls = 0;
            let total_sold_deals = 0;
            let total_written_premium = 0;
            let total_paid_commission = 0;
            let total_net_margin = 0;

            // Enhance user name if agent
            const userIds = rows.map(r => r.group_id).filter(id => id !== 'Unassigned' && id !== 'Company' && id !== null && id !== undefined);
            let userMap = new Map<string, { first: string, last: string }>();
            if (groupBy === 'agent' && userIds.length > 0) {
                const { rows: users } = await client.query('SELECT id, first_name, last_name FROM users WHERE id = ANY($1)', [userIds]);
                userMap = new Map(users.map(u => [u.id, { first: u.first_name, last: u.last_name }]));
            }

            // Enhance organization name
            const orgIds = rows.map(r => r.group_id).filter(id => id !== 'Unassigned' && id !== 'Company' && id !== null && id !== undefined);
            let orgMap = new Map<string, string>();
            if (groupBy === 'organization' && orgIds.length > 0) {
                const { rows: orgs } = await client.query('SELECT id, name FROM organizations WHERE id = ANY($1)', [orgIds]);
                orgMap = new Map(orgs.map(o => [o.id, o.name]));
            }

            const dtoRows = rows.map(r => {
                const spend = parseFloat(r.spend_attributed || '0');
                const calls = parseInt(r.calls_attributed || '0', 10);
                const q_calls = parseInt(r.qualified_calls_attributed || '0', 10);
                const sold = parseInt(r.policies_issued || '0', 10);
                const wp = parseFloat(r.ap_issued || '0');
                const paid = parseFloat(r.gross_commission || '0');
                const spread = parseFloat(r.house_spread || '0');
                const cb_debit = parseFloat(r.chargeback_debits || '0');
                const cb_credit = parseFloat(r.recovery_credits || '0');
                const netMargin = (paid + spread) - spend - cb_debit + cb_credit;

                total_spend += spend;
                total_calls += calls;
                total_qualified_calls += q_calls;
                total_sold_deals += sold;
                total_written_premium += wp;
                total_paid_commission += paid;
                total_net_margin += netMargin;

                let first_name = 'Company Spend';
                let last_name = '/ No Agent Yet';

                if (r.group_id === '2808be69-6db1-45b2-b720-cc8dbbab2c70') {
                    first_name = 'House';
                    last_name = 'Account';
                } else if (r.group_id === 'Company') {
                    first_name = 'Meta Coast';
                    last_name = 'Financial';
                } else if (r.group_id && r.group_id !== 'null' && userMap.has(r.group_id)) {
                    const u = userMap.get(r.group_id)!;
                    first_name = u.first;
                    last_name = u.last;
                } else if (r.group_id && r.group_id !== 'null' && orgMap.has(r.group_id)) {
                    first_name = orgMap.get(r.group_id)!;
                    last_name = '';
                } else if (r.group_name && r.group_name !== 'Unassigned' && r.group_name !== 'null') {
                    const parts = r.group_name.split(' ');
                    first_name = parts[0] || 'Company Spend';
                    last_name = parts.slice(1).join(' ') || '/ No Agent Yet';
                }

                return {
                    agent_id: r.group_id,
                    first_name,
                    last_name,
                    spend_attributed: spend,
                    calls_attributed: calls,
                    qualified_calls_attributed: q_calls,
                    sold_deals_attributed: sold,
                    cpa: sold > 0 ? spend / sold : 0,
                    cost_per_qualified_call: q_calls > 0 ? spend / q_calls : 0,
                    written_premium: wp,
                    paid_commission: paid,
                    net_margin: netMargin,
                    margin_per_dollar_spent: spend > 0 ? netMargin / spend : 0
                };
            });

            // Keep mapped DIRECT_ORG spend (where spend_attributed > 0 but agent_id is NULL) so it's not hidden!
            let filteredDtoRows = dtoRows;
            if (groupBy === 'agent') {
                filteredDtoRows = dtoRows.filter(row => (row.agent_id !== null && row.agent_id !== 'null' && row.agent_id !== undefined && row.agent_id !== 'Unassigned') || row.spend_attributed > 0);
            }

            const { rows: syncRows } = await client.query('SELECT MAX(created_at) as last_sync, MAX(attribution_date) as last_attr FROM agent_paid_media_facts');
            const lastSync = syncRows[0]?.last_sync ? new Date(syncRows[0].last_sync).toISOString() : new Date().toISOString();
            const lastAttr = syncRows[0]?.last_attr ? new Date(syncRows[0].last_attr).toISOString() : null;

            // Fetch unallocated spend metadata
            const unmappedRes = await client.query(`
                SELECT COUNT(*)::int as count, COALESCE(SUM(allocated_amount)::float, 0) as total
                FROM spend_allocations
                WHERE allocation_basis = 'UNALLOCATED'
            `);
            const unallocated_spend_count = unmappedRes.rows[0].count;
            const unallocated_spend_total = unmappedRes.rows[0].total;
            const has_unmapped_spend = unallocated_spend_count > 0;

            return NextResponse.json({
                ok: true,
                data: {
                    rows: filteredDtoRows,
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
                        latest_attribution_date: lastAttr || undefined,
                        unallocated_spend_count,
                        unallocated_spend_total,
                        has_unmapped_spend
                    }
                }
            });

        } finally {
            client.release();
        }
    } catch (e: any) {
        console.error('Admin Ad Performance endpoint error:', e);
        return NextResponse.json({ ok: false, error: { message: e.message, code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}
