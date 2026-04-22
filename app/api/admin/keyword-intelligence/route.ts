import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import { KeywordIntelligenceResponseDto, KeywordIntelligenceRowDto } from '@/lib/validators/ad-performance';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        const { searchParams } = new URL(request.url);
        const dateFrom = searchParams.get('dateFrom');
        const dateTo = searchParams.get('dateTo');
        let agentId = searchParams.get('agentId');
        let managerId = searchParams.get('managerId');
        
        // Role-based scoping enforcement
        // ADMIN / OPS: Full visibility, can filter by any agent or manager
        // MANAGER: Scoped exclusively to themselves and their direct reports
        // AGENT: Scoped exclusively to their own data
        
        if (!['AGENT', 'MANAGER', 'ADMIN', 'OPS'].includes(user.role)) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden', code: 'FORBIDDEN' } }, { status: 403 });
        }

        if (user.role === 'AGENT') {
            agentId = user.id;
            managerId = null;
        } else if (user.role === 'MANAGER') {
            // Force managerId filter, but allow them to filter down further by agentId if they want
            managerId = user.id;
        }
        
        // Granular intelligence query aggregating directly from agent_paid_media_intelligence
        let dateClauseFacts = '';
        const values: any[] = [];
        
        if (dateFrom) {
            dateClauseFacts += ` AND attribution_date >= $${values.length + 1}`;
            values.push(dateFrom);
        }
        if (dateTo) {
            dateClauseFacts += ` AND attribution_date <= $${values.length + 1}`;
            values.push(dateTo);
        }
        
        let agentClause = '';
        if (agentId) {
            agentClause += ` AND u.id = $${values.length + 1}`;
            values.push(agentId);
        }
        if (managerId) {
            agentClause += ` AND u.manager_id = $${values.length + 1}`;
            values.push(managerId);
        }

        const client = await pool.connect();
        
        try {
            const query = `
                SELECT 
                    af.campaign_name,
                    af.ad_group_name,
                    af.keyword_text,
                    af.did_number,
                    af.did_label,
                    SUM(af.spend_attributed) as spend_attributed,
                    SUM(af.calls_attributed) as calls_attributed,
                    SUM(af.qualified_calls_attributed) as qualified_calls_attributed,
                    SUM(af.leads_attributed) as leads_attributed,
                    SUM(af.sold_deals_attributed) as sold_deals_attributed
                FROM agent_paid_media_intelligence af
                JOIN users u ON u.id = af.agent_id
                WHERE 1=1 ${dateClauseFacts} ${agentClause}
                GROUP BY af.campaign_name, af.ad_group_name, af.keyword_text, af.did_number, af.did_label
                ORDER BY spend_attributed DESC;
            `;

            const { rows } = await client.query(query, values);

            const dtoRows: KeywordIntelligenceRowDto[] = rows.map(r => {
                const spend = parseFloat(r.spend_attributed);
                const calls = parseInt(r.calls_attributed, 10);
                const q_calls = parseInt(r.qualified_calls_attributed, 10);
                const leads = parseInt(r.leads_attributed, 10);
                const sold = parseInt(r.sold_deals_attributed, 10);

                return {
                    campaign_name: r.campaign_name || 'UNSPECIFIED',
                    ad_group_name: r.ad_group_name || 'UNSPECIFIED',
                    keyword_text: r.keyword_text || 'UNSPECIFIED',
                    did_number: r.did_number || null,
                    did_label: r.did_label || null,
                    spend_attributed: spend,
                    calls_attributed: calls,
                    qualified_calls_attributed: q_calls,
                    leads_attributed: leads,
                    sold_deals_attributed: sold,
                    cpa: sold > 0 ? spend / sold : 0,
                    cost_per_qualified_call: q_calls > 0 ? spend / q_calls : 0
                };
            });

            const responseDto: KeywordIntelligenceResponseDto = {
                rows: dtoRows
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
