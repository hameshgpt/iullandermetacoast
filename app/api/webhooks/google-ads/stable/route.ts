import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db/pool';
import { webhookFactSchema } from '@/lib/validators/ad-performance';
import { z } from 'zod';

export async function POST(request: NextRequest) {
    try {
        const token = request.headers.get('Authorization');
        if (token !== `Bearer ${process.env.ADS_WEBHOOK_SECRET}`) {
            console.warn('[Google Ads Webhook] Unauthorized request rejected');
            return NextResponse.json({ ok: false, error: { message: 'Unauthorized', code: 'UNAUTHORIZED' } }, { status: 401 });
        }

        const data = await request.json();
        
        if (!Array.isArray(data)) {
            return NextResponse.json({ ok: false, error: { message: 'Payload must be an array of facts', code: 'VALIDATION_ERROR' } }, { status: 400 });
        }

        const parsedArray = z.array(webhookFactSchema).safeParse(data);
        if (!parsedArray.success) {
            return NextResponse.json({ ok: false, error: { message: 'Schema validation failed', details: parsedArray.error.issues, code: 'VALIDATION_ERROR' } }, { status: 400 });
        }

        const validFacts = parsedArray.data;
        if (validFacts.length === 0) {
            console.log('[Google Ads Webhook] Received empty payload (0 valid facts)');
            return NextResponse.json({ ok: true, data: { processed: 0 } });
        }

        // Log incoming payload summary (no secrets)
        const spendDates = validFacts.map(f => f.attribution_date).filter(Boolean);
        const minDate = spendDates.length > 0 ? spendDates.sort()[0] : 'N/A';
        const maxDate = spendDates.length > 0 ? spendDates.sort().reverse()[0] : 'N/A';
        const payloadSpend = validFacts.reduce((s, f) => s + (Number(f.spend_attributed) || 0), 0);
        console.log(`[Google Ads Webhook] Received: ${validFacts.length} facts, dates ${minDate} to ${maxDate}, total spend $${payloadSpend.toFixed(2)}`);

        const client = await pool.connect();

        try {
            await client.query('BEGIN');
            
            // 1. Calculate Batch Totals
            let totalSpend = 0;
            for (const fact of validFacts) {
                totalSpend += Number(fact.spend_attributed) || 0;
            }

            // 2. Create the Batch
            const batchName = `Webhook Import - ${new Date().toISOString()}`;
            const batchRes = await client.query(`
                INSERT INTO paid_media_spend_batches (
                    source_platform, batch_name, raw_total_spend, allocated_total_spend, unallocated_total_spend, status, notes
                ) VALUES (
                    'GOOGLE_ADS_WEBHOOK', $1, $2, 0, 0, 'IMPORTED', 'Dynamic mapped payload'
                ) RETURNING id
            `, [batchName, totalSpend]);
            
            const batchId = batchRes.rows[0].id;

            let allocatedTotal = 0;
            let unallocatedTotal = 0;

            for (const fact of validFacts) {
                // Delete existing Webhook-sourced rows for this exact combination to simulate UPSERT idempotency
                await client.query(`
                    DELETE FROM paid_media_spend_rows 
                    WHERE source_platform = 'GOOGLE_ADS_WEBHOOK'
                    AND spend_date = $1
                    AND source_account_id = $2
                    AND source_campaign_id = $3
                    AND source_ad_group_id = $4
                `, [fact.attribution_date, fact.google_customer_id, fact.campaign_id, fact.ad_group_id]);

                // Insert Row
                const rowRes = await client.query(`
                    INSERT INTO paid_media_spend_rows (
                        batch_id, source_platform, campaign_name, ad_group_name, 
                        source_account_id, source_campaign_id, source_ad_group_id, 
                        spend_date, spend_amount, calls, metadata
                    ) VALUES (
                        $1, 'GOOGLE_ADS_WEBHOOK', $2, $3, $4, $5, $6, $7, $8, $9, $10
                    ) RETURNING id
                `, [
                    batchId, fact.campaign_name, fact.ad_group_name,
                    fact.google_customer_id, fact.campaign_id, fact.ad_group_id,
                    fact.attribution_date, fact.spend_attributed, fact.calls_attributed,
                    JSON.stringify({
                        keyword_id: fact.keyword_id,
                        qualified_calls: fact.qualified_calls_attributed,
                        leads: fact.leads_attributed,
                        sold_deals: fact.sold_deals_attributed,
                        did_number: fact.did_number,
                        did_label: fact.did_label,
                        landing_url: fact.landing_url
                    })
                ]);

                const rowId = rowRes.rows[0].id;

                // Resolve Mapping
                let mappedAgentId = null;
                let mappedOrgId = null;
                let allocationMode = 'UNALLOCATED';
                let notes = 'No mapping found - flagged as UNALLOCATED';

                const normalizedDid = fact.did_number ? fact.did_number.replace(/[\s\-\(\)\+]/g, '') : null;

                const checkMapping = async (whereClause: string, params: any[], matchType: string) => {
                    const { rows } = await client.query(`
                        SELECT agent_id, organization_id, allocation_mode, id as mapping_id
                        FROM paid_media_campaign_mappings
                        WHERE status = 'ACTIVE'
                        AND effective_start_date <= $1
                        AND (effective_end_date IS NULL OR effective_end_date > $1)
                        AND ${whereClause}
                        ORDER BY created_at DESC LIMIT 1
                    `, params);
                    if (rows.length > 0) return { ...rows[0], matchType };
                    return null;
                };

                let mappingResult = null;
                
                // Priority 1: Exact ad_group_id
                if (!mappingResult && fact.ad_group_id && fact.ad_group_id !== 'UNSPECIFIED') {
                    mappingResult = await checkMapping('ad_group_id = $2', [fact.attribution_date, fact.ad_group_id], 'EXACT_AD_GROUP');
                }
                // Priority 2: Exact campaign_id
                if (!mappingResult && fact.campaign_id && fact.campaign_id !== 'UNSPECIFIED') {
                    mappingResult = await checkMapping('campaign_id = $2', [fact.attribution_date, fact.campaign_id], 'EXACT_CAMPAIGN');
                }
                // Priority 3: Exact DID
                if (!mappingResult && normalizedDid) {
                    mappingResult = await checkMapping("REGEXP_REPLACE(did_number, '[\\s\\-\\(\\)\\+]', '', 'g') = $2", [fact.attribution_date, normalizedDid], 'EXACT_DID_DATE');
                }
                // Priority 4: Pattern Match
                if (!mappingResult && fact.campaign_name) {
                    mappingResult = await checkMapping('campaign_name = $2', [fact.attribution_date, fact.campaign_name], 'NAME_PATTERN');
                }

                if (mappingResult) {
                    console.log("Found mapping:", mappingResult);
                    allocationMode = mappingResult.allocation_mode;
                    notes = `Mapped via ${mappingResult.matchType}`;

                    if (allocationMode === 'DIRECT_AGENT' && mappingResult.agent_id) {
                        mappedAgentId = mappingResult.agent_id;
                        // Resolve org from active primary membership if possible
                        const { rows: memberships } = await client.query(`
                            SELECT organization_id, is_primary 
                            FROM organization_memberships 
                            WHERE user_id = $1 AND is_active = true
                        `, [mappedAgentId]);
                        if (memberships.length === 1) {
                            mappedOrgId = memberships[0].organization_id;
                        } else if (memberships.length > 1) {
                            const primary = memberships.filter(m => m.is_primary);
                            if (primary.length === 1) mappedOrgId = primary[0].organization_id;
                        }
                    } else if (allocationMode === 'DIRECT_ORG' && mappingResult.organization_id) {
                        mappedOrgId = mappingResult.organization_id;
                    }
                }

                if (allocationMode === 'UNALLOCATED') {
                    unallocatedTotal += Number(fact.spend_attributed) || 0;
                } else {
                    allocatedTotal += Number(fact.spend_attributed) || 0;
                }

                let allocationBasis = allocationMode === 'UNALLOCATED' ? 'UNALLOCATED' : 'DIRECT_MATCH';

                // Insert Allocation
                await client.query(`
                    INSERT INTO spend_allocations (
                        spend_row_id, agent_id, organization_id, allocation_basis, allocated_amount, notes
                    ) VALUES (
                        $1, $2, $3, $4, $5, $6
                    )
                `, [rowId, mappedAgentId, mappedOrgId, allocationBasis, fact.spend_attributed, notes]);
            }

            // Finalize Batch
            await client.query(`
                UPDATE paid_media_spend_batches
                SET allocated_total_spend = $1, unallocated_total_spend = $2, status = 'RECONCILED'
                WHERE id = $3
            `, [allocatedTotal, unallocatedTotal, batchId]);

            // Emit System Event
            await client.query(`
                INSERT INTO system_events (event_type, entity_type, entity_id, payload)
                VALUES ('SPEND_BATCH_RECONCILED', 'PAID_MEDIA_SPEND_BATCH', $1, $2)
            `, [batchId, JSON.stringify({ raw: totalSpend, allocated: allocatedTotal, unallocated: unallocatedTotal, rows: validFacts.length })]);
            
            await client.query('COMMIT');

            console.log(`[Google Ads Webhook] Committed: batchId=${batchId}, rows=${validFacts.length}, spend=$${totalSpend.toFixed(2)}, allocated=$${allocatedTotal.toFixed(2)}, unallocated=$${unallocatedTotal.toFixed(2)}`);

            return NextResponse.json({ ok: true, data: { processed: validFacts.length, batchId, totalSpend, allocatedTotal, unallocatedTotal } });
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }

    } catch (error: any) {
        console.error('Ads webhook error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message, code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}
