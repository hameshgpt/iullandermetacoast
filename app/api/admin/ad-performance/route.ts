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
        
        // Build date clause for call_facts
        let dateClause = '';
        const values: any[] = [];

        if (dateFrom) {
            dateClause += ` AND cf.call_date >= $${values.length + 1}`;
            values.push(dateFrom);
        }
        if (dateTo) {
            dateClause += ` AND cf.call_date <= $${values.length + 1}`;
            values.push(dateTo);
        }

        if (!dateFrom && !dateTo) {
            const period = searchParams.get('period') || 'all';
            if (period === 'today') {
                dateClause += ` AND cf.call_date >= current_date`;
            } else if (period === 'week') {
                dateClause += ` AND cf.call_date >= date_trunc('week', current_date)`;
            } else if (period === 'month') {
                dateClause += ` AND cf.call_date >= date_trunc('month', current_date)`;
            }
        }

        // Build filter clauses
        let filterClause = '';
        if (agentId) {
            filterClause += ` AND cf.agent_id = $${values.length + 1}`;
            values.push(agentId);
        }
        if (organizationId) {
            filterClause += ` AND cf.organization_id = $${values.length + 1}`;
            values.push(organizationId);
        }

        const client = await pool.connect();
        
        try {
            // Pre-aggregate ISSUED applications by agent_id — same proven pattern as call-performance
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

            // Get total Google Ads spend — scoped for agency owners
            let totalGoogleAdsSpend: number;
            if (organizationId && (user.membership_role === 'ORG_OWNER' || user.membership_role === 'ORG_ADMIN' || user.membership_role === 'ORG_MANAGER')) {
                // Agency owners see their org-allocated spend (from call_spend_allocations which has organization_id)
                const { rows: [orgSpend] } = await client.query(
                    'SELECT COALESCE(SUM(allocated_spend), 0)::float as total FROM call_spend_allocations WHERE organization_id = $1',
                    [organizationId]
                );
                totalGoogleAdsSpend = orgSpend.total;
            } else {
                // Global admins see total Google Ads spend from source-of-truth
                const { rows: [spendTotals] } = await client.query(
                    'SELECT COALESCE(SUM(spend_amount), 0)::float as total_google_ads_spend FROM paid_media_spend_rows'
                );
                totalGoogleAdsSpend = spendTotals.total_google_ads_spend;
            }

            // Get last Google Ads spend sync time from the actual webhook import batches
            const { rows: syncRows } = await client.query(
                "SELECT MAX(imported_at) as last_sync FROM paid_media_spend_batches WHERE source_platform = 'GOOGLE_ADS_WEBHOOK'"
            );
            const lastSync = syncRows[0]?.last_sync ? new Date(syncRows[0].last_sync).toISOString() : null;

            // Get latest attribution date from actual spend data
            const { rows: attrRows } = await client.query(
                'SELECT MAX(spend_date) as latest_date FROM paid_media_spend_rows'
            );
            const latestAttributionDate = attrRows[0]?.latest_date ? new Date(attrRows[0].latest_date).toISOString() : null;

            if (groupBy === 'agent' || groupBy === 'company') {
                // ═══════════════════════════════════════════════════════════
                // AGENT / COMPANY view — uses call_facts + agent_book (proven pattern)
                // Includes Company Review row for unattributed spend
                // ═══════════════════════════════════════════════════════════

                // Agent-level rows (including agent_id IS NULL for company review)
                const agentRes = await client.query(`
                    WITH ${agentBookCTE}
                    SELECT 
                        cf.agent_id,
                        COALESCE(u.first_name, CASE WHEN cf.agent_id IS NULL THEN 'Company Review' ELSE 'Unknown' END) as first_name,
                        COALESCE(u.last_name, CASE WHEN cf.agent_id IS NULL THEN '/ Unattributed' ELSE '' END) as last_name,
                        COALESCE(SUM(csa.allocated_spend), 0)::float as spend,
                        COUNT(cf.id)::int as calls,
                        COUNT(cf.id) FILTER (WHERE cf.is_qualified_call = true)::int as qualified_calls,
                        COALESCE(ab.deals, 0)::int as deals,
                        COALESCE(ab.ap, 0)::float as ap
                    FROM call_facts cf
                    LEFT JOIN call_spend_allocations csa ON csa.call_fact_id = cf.id
                    LEFT JOIN users u ON u.id = cf.agent_id
                    LEFT JOIN agent_book ab ON ab.agent_id = cf.agent_id
                    WHERE 1=1 ${dateClause} ${filterClause}
                    GROUP BY cf.agent_id, u.first_name, u.last_name, ab.deals, ab.ap
                    ORDER BY spend DESC
                `, values);

                // Compute totals from the rows
                let agentAllocatedSpend = 0;
                let companyReviewSpend = 0;
                let totalCalls = 0;
                let totalQualifiedCalls = 0;
                let totalSoldDeals = 0;
                let totalWrittenPremium = 0;

                const rows = agentRes.rows.map(r => {
                    const isCompanyReview = r.agent_id === null;
                    const spend = +r.spend;
                    const calls = +r.calls;
                    const qualifiedCalls = +r.qualified_calls;
                    const deals = +r.deals;
                    const ap = +r.ap;

                    totalCalls += calls;
                    totalQualifiedCalls += qualifiedCalls;

                    if (isCompanyReview) {
                        companyReviewSpend += spend;
                    } else {
                        agentAllocatedSpend += spend;
                        totalSoldDeals += deals;
                        totalWrittenPremium += ap;
                    }

                    return {
                        agent_id: r.agent_id,
                        first_name: r.first_name,
                        last_name: r.last_name,
                        spend_attributed: spend,
                        calls_attributed: calls,
                        qualified_calls_attributed: qualifiedCalls,
                        sold_deals_attributed: deals,
                        cpa: deals > 0 ? spend / deals : 0,
                        cost_per_qualified_call: qualifiedCalls > 0 ? spend / qualifiedCalls : 0,
                        written_premium: ap,
                        paid_commission: 0,
                        net_margin: 0,
                        margin_per_dollar_spent: 0
                    };
                }).filter(r => r.agent_id !== null || r.spend_attributed > 0);

                // Also account for Google Ads spend with no call_facts at all
                const noCallFactsSpend = Math.max(0, totalGoogleAdsSpend - agentAllocatedSpend - companyReviewSpend);

                // The "Total Spend" in the summary = full Google Ads spend
                const totalSpend = totalGoogleAdsSpend;

                if (groupBy === 'company') {
                    const companyRow = {
                        agent_id: 'Company',
                        first_name: 'Meta Coast',
                        last_name: 'Financial',
                        spend_attributed: totalSpend,
                        calls_attributed: totalCalls,
                        qualified_calls_attributed: totalQualifiedCalls,
                        sold_deals_attributed: totalSoldDeals,
                        cpa: totalSoldDeals > 0 ? totalSpend / totalSoldDeals : 0,
                        cost_per_qualified_call: totalQualifiedCalls > 0 ? totalSpend / totalQualifiedCalls : 0,
                        written_premium: totalWrittenPremium,
                        paid_commission: 0,
                        net_margin: 0,
                        margin_per_dollar_spent: 0
                    };

                    return NextResponse.json({
                        ok: true,
                        data: {
                            rows: [companyRow],
                            summary: {
                                total_spend: totalSpend,
                                total_google_ads_spend: totalGoogleAdsSpend,
                                agent_allocated_spend: agentAllocatedSpend,
                                company_review_spend: companyReviewSpend + noCallFactsSpend,
                                total_calls: totalCalls,
                                total_qualified_calls: totalQualifiedCalls,
                                total_sold_deals: totalSoldDeals,
                                blended_cpa: totalSoldDeals > 0 ? totalSpend / totalSoldDeals : 0,
                                blended_cost_per_qualified_call: totalQualifiedCalls > 0 ? totalSpend / totalQualifiedCalls : 0,
                                total_written_premium: totalWrittenPremium,
                                total_paid_commission: 0,
                                total_net_margin: 0,
                                blended_margin_per_dollar_spent: 0,
                                last_sync_time: lastSync,
                                latest_attribution_date: latestAttributionDate,
                                unallocated_spend_count: 0,
                                unallocated_spend_total: 0,
                                has_unmapped_spend: false
                            }
                        }
                    });
                }

                return NextResponse.json({
                    ok: true,
                    data: {
                        rows,
                        summary: {
                            total_spend: totalSpend,
                            total_google_ads_spend: totalGoogleAdsSpend,
                            agent_allocated_spend: agentAllocatedSpend,
                            company_review_spend: companyReviewSpend + noCallFactsSpend,
                            total_calls: totalCalls,
                            total_qualified_calls: totalQualifiedCalls,
                            total_sold_deals: totalSoldDeals,
                            blended_cpa: totalSoldDeals > 0 ? agentAllocatedSpend / totalSoldDeals : 0,
                            blended_cost_per_qualified_call: totalQualifiedCalls > 0 ? agentAllocatedSpend / totalQualifiedCalls : 0,
                            total_written_premium: totalWrittenPremium,
                            total_paid_commission: 0,
                            total_net_margin: 0,
                            blended_margin_per_dollar_spent: 0,
                            last_sync_time: lastSync,
                            latest_attribution_date: latestAttributionDate,
                            unallocated_spend_count: 0,
                            unallocated_spend_total: 0,
                            has_unmapped_spend: false
                        }
                    }
                });
            } else {
                // ═══════════════════════════════════════════════════════════
                // CAMPAIGN / DATE / ORGANIZATION view
                // Uses call_facts + call_spend_allocations with campaign mapping
                // Campaign view is spend/call-only (no agent→deal attribution at campaign level)
                // ═══════════════════════════════════════════════════════════

                // Build campaign-level aggregation from call_spend_allocations + call_facts
                const campaignRes = await client.query(`
                    SELECT 
                        COALESCE(pcm.campaign_id, 'UNSPECIFIED') as campaign_id,
                        COALESCE(pcm.campaign_name, COALESCE(pcm.carrier, 'Unassigned')) as campaign_name,
                        COALESCE(SUM(csa.allocated_spend), 0)::float as spend,
                        COUNT(DISTINCT cf.id)::int as calls,
                        COUNT(DISTINCT cf.id) FILTER (WHERE cf.is_qualified_call = true)::int as qualified_calls
                    FROM call_facts cf
                    LEFT JOIN call_spend_allocations csa ON csa.call_fact_id = cf.id
                    LEFT JOIN paid_media_campaign_mappings pcm ON csa.paid_media_campaign_mapping_id = pcm.id
                    WHERE 1=1 ${dateClause} ${filterClause}
                    GROUP BY COALESCE(pcm.campaign_id, 'UNSPECIFIED'),
                             COALESCE(pcm.campaign_name, COALESCE(pcm.carrier, 'Unassigned'))
                    ORDER BY spend DESC
                `, values);

                let total_spend = 0;
                let total_calls = 0;
                let total_qualified_calls = 0;

                const dtoRows = campaignRes.rows.map(r => {
                    const spend = +r.spend;
                    const calls = +r.calls;
                    const q_calls = +r.qualified_calls;

                    total_spend += spend;
                    total_calls += calls;
                    total_qualified_calls += q_calls;

                    return {
                        agent_id: r.campaign_id,
                        first_name: r.campaign_name || r.campaign_id,
                        last_name: '',
                        spend_attributed: spend,
                        calls_attributed: calls,
                        qualified_calls_attributed: q_calls,
                        sold_deals_attributed: 0,
                        cpa: 0,
                        cost_per_qualified_call: q_calls > 0 ? spend / q_calls : 0,
                        written_premium: 0,
                        paid_commission: 0,
                        net_margin: 0,
                        margin_per_dollar_spent: 0
                    };
                });

                return NextResponse.json({
                    ok: true,
                    data: {
                        rows: dtoRows,
                        summary: {
                            total_spend: totalGoogleAdsSpend,
                            total_google_ads_spend: totalGoogleAdsSpend,
                            agent_allocated_spend: total_spend,
                            company_review_spend: totalGoogleAdsSpend - total_spend,
                            total_calls,
                            total_qualified_calls,
                            total_sold_deals: 0,
                            blended_cpa: 0,
                            blended_cost_per_qualified_call: total_qualified_calls > 0 ? total_spend / total_qualified_calls : 0,
                            total_written_premium: 0,
                            total_paid_commission: 0,
                            total_net_margin: 0,
                            blended_margin_per_dollar_spent: 0,
                            last_sync_time: lastSync,
                            latest_attribution_date: latestAttributionDate,
                            unallocated_spend_count: 0,
                            unallocated_spend_total: 0,
                            has_unmapped_spend: false
                        }
                    }
                });
            }

        } finally {
            client.release();
        }
    } catch (e: any) {
        console.error('Admin Ad Performance endpoint error:', e);
        return NextResponse.json({ ok: false, error: { message: e.message, code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}
