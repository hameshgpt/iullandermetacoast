import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db/pool';
import { webhookIntelligenceSchema } from '@/lib/validators/ad-performance';
import { z } from 'zod';

export async function POST(request: NextRequest) {
    try {
        const token = request.headers.get('Authorization');
        if (token !== `Bearer ${process.env.ADS_WEBHOOK_SECRET}`) {
            return NextResponse.json({ ok: false, error: { message: 'Unauthorized', code: 'UNAUTHORIZED' } }, { status: 401 });
        }

        const data = await request.json();
        
        if (!Array.isArray(data)) {
            return NextResponse.json({ ok: false, error: { message: 'Payload must be an array of facts', code: 'VALIDATION_ERROR' } }, { status: 400 });
        }

        const parsedArray = z.array(webhookIntelligenceSchema).safeParse(data);
        if (!parsedArray.success) {
            return NextResponse.json({ ok: false, error: { message: 'Schema validation failed', details: parsedArray.error.issues, code: 'VALIDATION_ERROR' } }, { status: 400 });
        }

        const validFacts = parsedArray.data;
        if (validFacts.length === 0) {
            return NextResponse.json({ ok: true, data: { processed: 0 } });
        }

        const client = await pool.connect();

        try {
            await client.query('BEGIN');
            
            for (const fact of validFacts) {
                // Idempotency: Delete existing intelligence rows for this exact combination
                await client.query(`
                    DELETE FROM agent_paid_media_intelligence 
                    WHERE attribution_date = $1
                    AND google_customer_id = $2
                    AND campaign_id = $3
                    AND ad_group_id = $4
                    AND keyword_id = $5
                `, [fact.attribution_date, fact.google_customer_id, fact.campaign_id, fact.ad_group_id, fact.keyword_id]);

                // Resolve Mapping
                let mappedAgentId = null;
                let mappedOrgId = null;

                const normalizedDid = fact.did_number ? fact.did_number.replace(/[\s\-\(\)\+]/g, '') : null;

                const checkMapping = async (whereClause: string, params: any[]) => {
                    const { rows } = await client.query(`
                        SELECT agent_id, organization_id, allocation_mode
                        FROM paid_media_campaign_mappings
                        WHERE status = 'ACTIVE'
                        AND effective_start_date <= $1
                        AND (effective_end_date IS NULL OR effective_end_date > $1)
                        AND ${whereClause}
                        ORDER BY created_at DESC LIMIT 1
                    `, params);
                    if (rows.length > 0) return rows[0];
                    return null;
                };

                let mappingResult = null;
                
                // Priority 1: Exact ad_group_id
                if (!mappingResult && fact.ad_group_id && fact.ad_group_id !== 'UNSPECIFIED') {
                    mappingResult = await checkMapping('ad_group_id = $2', [fact.attribution_date, fact.ad_group_id]);
                }
                // Priority 2: Exact campaign_id
                if (!mappingResult && fact.campaign_id && fact.campaign_id !== 'UNSPECIFIED') {
                    mappingResult = await checkMapping('campaign_id = $2', [fact.attribution_date, fact.campaign_id]);
                }
                // Priority 3: Exact DID
                if (!mappingResult && normalizedDid) {
                    mappingResult = await checkMapping("REGEXP_REPLACE(did_number, '[\\s\\-\\(\\)\\+]', '', 'g') = $2", [fact.attribution_date, normalizedDid]);
                }
                // Priority 4: Pattern Match
                if (!mappingResult && fact.campaign_name) {
                    mappingResult = await checkMapping('campaign_name = $2', [fact.attribution_date, fact.campaign_name]);
                }

                if (mappingResult) {
                    if (mappingResult.allocation_mode === 'DIRECT_AGENT' && mappingResult.agent_id) {
                        mappedAgentId = mappingResult.agent_id;
                        // Resolve org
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
                    } else if (mappingResult.allocation_mode === 'DIRECT_ORG' && mappingResult.organization_id) {
                        mappedOrgId = mappingResult.organization_id;
                    }
                }

                // Insert Row
                if (mappedOrgId) {
                    await client.query(`
                        INSERT INTO public.agent_paid_media_intelligence (
                            agent_id, organization_id, attribution_date, google_customer_id, campaign_id, campaign_name, 
                            ad_group_id, ad_group_name, keyword_id, keyword_text, spend_attributed, calls_attributed, 
                            qualified_calls_attributed, leads_attributed, sold_deals_attributed, did_number, did_label
                        ) VALUES (
                            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17
                        )
                    `, [
                        mappedAgentId, mappedOrgId, fact.attribution_date, fact.google_customer_id, fact.campaign_id, fact.campaign_name,
                        fact.ad_group_id, fact.ad_group_name, fact.keyword_id, fact.keyword_text, fact.spend_attributed, fact.calls_attributed,
                        fact.qualified_calls_attributed, fact.leads_attributed, fact.sold_deals_attributed, fact.did_number, fact.did_label
                    ]);
                }
            }
            
            await client.query('COMMIT');
            return NextResponse.json({ ok: true, data: { processed: validFacts.length } });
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
