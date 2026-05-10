import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db/pool';
import { webhookFactSchema } from '@/lib/validators/ad-performance';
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

        const parsedArray = z.array(webhookFactSchema).safeParse(data);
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
                    'GOOGLE_ADS_WEBHOOK', $1, $2, $2, 0, 'RECONCILED', 'Direct mapped payload from legacy webhook'
                ) RETURNING id
            `, [batchName, totalSpend]);
            
            const batchId = batchRes.rows[0].id;

            // 3. Instead of complex ON CONFLICT across two normalized tables, we first clear out the existing webhook data for these exact agent/date combinations to maintain idempotency.
            // (Assuming the webhook is authoritative for the agent+date it sends)
            for (const fact of validFacts) {
                // Delete existing Webhook-sourced rows for this exact combination to simulate UPSERT
                await client.query(`
                    DELETE FROM paid_media_spend_rows 
                    WHERE source_platform = 'GOOGLE_ADS_WEBHOOK'
                    AND spend_date = $1
                    AND source_account_id = $2
                    AND source_campaign_id = $3
                    AND source_ad_group_id = $4
                    AND id IN (
                        SELECT spend_row_id FROM spend_allocations WHERE agent_id = $5
                    )
                `, [fact.attribution_date, fact.google_customer_id, fact.campaign_id, fact.ad_group_id, fact.agent_id]);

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
                        did_label: fact.did_label
                    })
                ]);

                const rowId = rowRes.rows[0].id;

                // Insert Allocation
                await client.query(`
                    INSERT INTO spend_allocations (
                        spend_row_id, agent_id, allocation_basis, allocated_amount, notes
                    ) VALUES (
                        $1, $2, 'DIRECT_MATCH', $3, 'Direct assignment from webhook payload'
                    )
                `, [rowId, fact.agent_id, fact.spend_attributed]);
            }

            // Emit System Event
            await client.query(`
                INSERT INTO system_events (event_type, entity_type, entity_id, payload)
                VALUES ('SPEND_BATCH_RECONCILED', 'PAID_MEDIA_SPEND_BATCH', $1, $2)
            `, [batchId, JSON.stringify({ raw: totalSpend, allocated: totalSpend, rows: validFacts.length })]);
            
            await client.query('COMMIT');
            return NextResponse.json({ ok: true, data: { processed: validFacts.length, batchId } });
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
