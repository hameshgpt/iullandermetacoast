import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db/pool';
import { webhookIntelligenceSchema } from '@/lib/validators/ad-performance';
import { z } from 'zod';

export async function POST(request: NextRequest) {
    try {
        const token = request.headers.get('Authorization');
        // Basic static token check for webhook
        if (token !== `Bearer ${process.env.ADS_WEBHOOK_SECRET}`) {
            return NextResponse.json({ ok: false, error: { message: 'Unauthorized', code: 'UNAUTHORIZED' } }, { status: 401 });
        }

        const data = await request.json();
        
        if (!Array.isArray(data)) {
            return NextResponse.json({ ok: false, error: { message: 'Payload must be an array of facts', code: 'VALIDATION_ERROR' } }, { status: 400 });
        }

        // Validate entire payload array cleanly before DB connection
        const parsedArray = z.array(webhookIntelligenceSchema).safeParse(data);
        if (!parsedArray.success) {
            return NextResponse.json({ ok: false, error: { message: 'Schema validation failed', details: parsedArray.error.issues, code: 'VALIDATION_ERROR' } }, { status: 400 });
        }

        const validFacts = parsedArray.data;

        const client = await pool.connect();

        try {
            await client.query('BEGIN');
            
            for (const fact of validFacts) {
                const {
                    agent_id,
                    attribution_date,
                    google_customer_id,
                    campaign_id,
                    campaign_name,
                    ad_group_id,
                    ad_group_name,
                    keyword_id,
                    keyword_text,
                    spend_attributed,
                    calls_attributed,
                    qualified_calls_attributed,
                    leads_attributed,
                    sold_deals_attributed,
                    did_number,
                    did_label
                } = fact;

                await client.query(`
                    INSERT INTO public.agent_paid_media_intelligence (
                        agent_id, attribution_date, google_customer_id, campaign_id, campaign_name, 
                        ad_group_id, ad_group_name, keyword_id, keyword_text, spend_attributed, calls_attributed, 
                        qualified_calls_attributed, leads_attributed, sold_deals_attributed, did_number, did_label
                    ) VALUES (
                        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16
                    ) ON CONFLICT (agent_id, attribution_date, google_customer_id, campaign_id, ad_group_id, keyword_id)
                    DO UPDATE SET 
                        spend_attributed = EXCLUDED.spend_attributed,
                        calls_attributed = EXCLUDED.calls_attributed,
                        qualified_calls_attributed = EXCLUDED.qualified_calls_attributed,
                        leads_attributed = EXCLUDED.leads_attributed,
                        sold_deals_attributed = EXCLUDED.sold_deals_attributed,
                        campaign_name = EXCLUDED.campaign_name,
                        ad_group_name = EXCLUDED.ad_group_name,
                        keyword_text = EXCLUDED.keyword_text,
                        did_number = EXCLUDED.did_number,
                        did_label = EXCLUDED.did_label,
                        updated_at = NOW();
                `, [
                    agent_id, attribution_date, google_customer_id, campaign_id, campaign_name,
                    ad_group_id, ad_group_name, keyword_id, keyword_text, spend_attributed, calls_attributed,
                    qualified_calls_attributed, leads_attributed, sold_deals_attributed, did_number, did_label
                ]);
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
