import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db/pool';
import { logSystemEvent } from '../../audit';
import { PaidMediaAutoResolverService } from '@/lib/services/paid-media-auto-resolver.service';

export async function POST(request: NextRequest) {
    const client = await pool.connect();
    try {
        const body = await request.json();
        const { rows, format } = body;

        if (!Array.isArray(rows) || rows.length === 0) {
            return NextResponse.json({ ok: false, error: 'Rows array is required' }, { status: 400 });
        }

        await client.query('BEGIN');

        const actorUserId = request.headers.get('x-user-id') || '4f22763b-b04c-4ba1-ab54-026166cab0d4';
        
        let insertedCount = 0;
        let createdMappings = [];

        if (format === 'CALL_ASSET_REPORT' || rows[0].call_asset_phone_number) {
            // Google Ads Call Asset Report Ingestion Flow (Addresses User Request 1)
            const result = await PaidMediaAutoResolverService.ingestCallAssets(client, rows, actorUserId);
            insertedCount = result.successCount;
            createdMappings = result.createdMappings;
            await logSystemEvent(client, 'CALL_ASSET_REPORT_IMPORTED', 'paid_media_campaign_mappings', null, actorUserId, { imported_count: insertedCount });
        } else {
            // Standard Campaign Mapping CSV Fallback Ingestion Flow
            for (const row of rows) {
                const res = await client.query(`
                    INSERT INTO paid_media_campaign_mappings (
                        google_customer_id, campaign_id, campaign_name, ad_group_id, ad_group_name, 
                        did_number, did_label, carrier, carrier_id, source, agent_id, organization_id, 
                        allocation_mode, status, effective_start_date, effective_end_date
                    ) VALUES (
                        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16
                    ) RETURNING *
                `, [
                    row.google_customer_id || null, row.campaign_id || null, row.campaign_name || null,
                    row.ad_group_id || null, row.ad_group_name || null, row.did_number || null, 
                    row.did_label || null, row.carrier || null, row.carrier_id || null, row.source || null,
                    row.agent_id || null, row.organization_id || null, row.allocation_mode || 'UNALLOCATED', 
                    'ACTIVE', row.effective_start_date || new Date().toISOString().split('T')[0], row.effective_end_date || null
                ]);
                createdMappings.push(res.rows[0]);
                insertedCount++;
            }
            await logSystemEvent(client, 'CSV_MAPPING_IMPORT_APPLIED', 'paid_media_campaign_mappings', null, actorUserId, { imported_count: insertedCount });
        }

        await client.query('COMMIT');
        return NextResponse.json({ ok: true, count: insertedCount, mappings: createdMappings });
    } catch (e: any) {
        await client.query('ROLLBACK');
        console.error('CSV import error:', e);
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    } finally {
        client.release();
    }
}
