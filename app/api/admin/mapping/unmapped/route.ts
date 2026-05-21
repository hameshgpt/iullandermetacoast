import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db/pool';
import { logSystemEvent } from '../audit';
import { normalizeDid } from '../utils';

export async function GET(request: NextRequest) {
    try {
        const { rows } = await pool.query(`
            SELECT sa.id as allocation_id, sa.allocated_amount, pr.* 
            FROM spend_allocations sa
            JOIN paid_media_spend_rows pr ON sa.spend_row_id = pr.id
            WHERE sa.allocation_basis = 'UNALLOCATED'
            ORDER BY pr.spend_date DESC
            LIMIT 100
        `);
        return NextResponse.json({ ok: true, data: rows });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    const client = await pool.connect();
    try {
        const body = await request.json();
        const { mapping, matchIds } = body; // UI can explicitly pass matched allocation IDs to update
        
        await client.query('BEGIN');

        // 1. Create the new mapping rule
        const { rows: mappingRows } = await client.query(`
            INSERT INTO paid_media_campaign_mappings (
                google_customer_id, campaign_id, campaign_name, ad_group_id, ad_group_name, 
                did_number, did_label, carrier, carrier_id, source, agent_id, organization_id, 
                allocation_mode, status, effective_start_date, effective_end_date
            ) VALUES (
                $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16
            ) RETURNING *
        `, [
            mapping.google_customer_id || null, mapping.campaign_id || null, mapping.campaign_name || null,
            mapping.ad_group_id || null, mapping.ad_group_name || null, mapping.did_number || null, 
            mapping.did_label || null, mapping.carrier || null, mapping.carrier_id || null, mapping.source || null,
            mapping.agent_id || null, mapping.organization_id || null, mapping.allocation_mode || 'DIRECT_MATCH', 
            'ACTIVE', mapping.effective_start_date || new Date().toISOString().split('T')[0], mapping.effective_end_date || null
        ]);

        const newMapping = mappingRows[0];
        const actorUserId = request.headers.get('x-user-id') || '00000000-0000-0000-0000-000000000000';
        await logSystemEvent(client, 'MAPPING_CREATED', 'paid_media_campaign_mappings', newMapping.id, actorUserId, newMapping);

        // 2. Resolve Unallocated Spend (UPDATE, no double counting)
        // If the UI passes exact IDs from the preview, use those. Otherwise do a dynamic match.
        let resolvedCount = 0;
        if (Array.isArray(matchIds) && matchIds.length > 0) {
            const { rowCount } = await client.query(`
                UPDATE spend_allocations
                SET allocation_basis = 'DIRECT_MATCH', 
                    agent_id = $1, 
                    organization_id = $2
                WHERE id = ANY($3) AND allocation_basis = 'UNALLOCATED'
            `, [newMapping.agent_id, newMapping.organization_id, matchIds]);
            resolvedCount = rowCount || 0;
        }

        await logSystemEvent(client, 'UNMAPPED_SPEND_RESOLVED', 'paid_media_campaign_mappings', newMapping.id, actorUserId, { resolvedCount, mapping: newMapping });

        await client.query('COMMIT');
        return NextResponse.json({ ok: true, data: newMapping, resolvedCount });
    } catch (e: any) {
        await client.query('ROLLBACK');
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    } finally {
        client.release();
    }
}
