import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db/pool';
import { logSystemEvent } from '../audit';
import { determineMappingConfidence } from '../utils';

export async function GET(request: NextRequest) {
    try {
        const { rows } = await pool.query(`
            SELECT * FROM paid_media_campaign_mappings
            ORDER BY status ASC, created_at DESC
        `);

        const enriched = rows.map(r => ({
            ...r,
            ...determineMappingConfidence(r)
        }));

        return NextResponse.json({ ok: true, data: enriched });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        
        const { rows } = await pool.query(`
            INSERT INTO paid_media_campaign_mappings (
                google_customer_id, campaign_id, campaign_name, ad_group_id, ad_group_name, 
                did_number, did_label, carrier, carrier_id, source, agent_id, organization_id, 
                allocation_mode, status, effective_start_date, effective_end_date
            ) VALUES (
                $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16
            ) RETURNING *
        `, [
            body.google_customer_id || null, body.campaign_id || null, body.campaign_name || null,
            body.ad_group_id || null, body.ad_group_name || null, body.did_number || null, 
            body.did_label || null, body.carrier || null, body.carrier_id || null, body.source || null,
            body.agent_id || null, body.organization_id || null, body.allocation_mode || 'UNALLOCATED', 
            'ACTIVE', body.effective_start_date || new Date().toISOString().split('T')[0], body.effective_end_date || null
        ]);

        const actorUserId = request.headers.get('x-user-id') || '00000000-0000-0000-0000-000000000000';
        await logSystemEvent(pool, 'MAPPING_CREATED', 'paid_media_campaign_mappings', rows[0].id, actorUserId, body);

        return NextResponse.json({ ok: true, data: rows[0] });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    }
}

export async function PUT(request: NextRequest) {
    try {
        const body = await request.json();
        const { id, effective_end_date } = body;

        if (!id || !effective_end_date) {
            return NextResponse.json({ ok: false, error: 'ID and effective_end_date are required' }, { status: 400 });
        }

        const { rows } = await pool.query(`
            UPDATE paid_media_campaign_mappings
            SET status = 'ENDED', effective_end_date = $2
            WHERE id = $1
            RETURNING *
        `, [id, effective_end_date]);

        const actorUserId = request.headers.get('x-user-id') || '00000000-0000-0000-0000-000000000000';
        await logSystemEvent(pool, 'MAPPING_ENDED', 'paid_media_campaign_mappings', rows[0].id, actorUserId, { previous: rows[0], end_date: effective_end_date });

        return NextResponse.json({ ok: true, data: rows[0] });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    }
}
