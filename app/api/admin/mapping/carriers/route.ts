import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db/pool';
import { logSystemEvent } from '../audit';
import { normalizeDid } from '../utils';

export async function GET(request: NextRequest) {
    try {
        const { rows } = await pool.query(`
            SELECT * FROM carrier_did_inventory
            ORDER BY created_at DESC
        `);
        return NextResponse.json({ ok: true, data: rows });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        
        const { normalized, e164 } = normalizeDid(body.did_number);
        
        let query;
        let values;
        let action;

        if (body.id) {
            query = `
                UPDATE carrier_did_inventory SET
                    carrier_name = $2, did_number = $3, did_number_normalized = $4,
                    did_number_e164 = $5, did_label = $6, landing_domain = $7, is_active = $8, updated_at = NOW()
                WHERE id = $1 RETURNING *
            `;
            values = [
                body.id, body.carrier_name, body.did_number, normalized, e164, 
                body.did_label || '', body.landing_domain || '', body.is_active !== false
            ];
            action = 'CARRIER_DID_UPDATED';
        } else {
            query = `
                INSERT INTO carrier_did_inventory (
                    carrier_name, did_number, did_number_normalized, did_number_e164, 
                    did_label, landing_domain, is_active, effective_start_date
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *
            `;
            values = [
                body.carrier_name, body.did_number, normalized, e164,
                body.did_label || '', body.landing_domain || '', body.is_active !== false,
                new Date().toISOString().split('T')[0]
            ];
            action = 'CARRIER_DID_CREATED';
        }

        const { rows } = await pool.query(query, values);
        const actorUserId = request.headers.get('x-user-id') || '00000000-0000-0000-0000-000000000000';
        await logSystemEvent(pool, action, 'carrier_did_inventory', rows[0].id, actorUserId, rows[0]);

        return NextResponse.json({ ok: true, data: rows[0] });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    }
}
