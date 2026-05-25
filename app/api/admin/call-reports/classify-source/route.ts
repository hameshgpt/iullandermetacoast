import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
    const client = await pool.connect();
    try {
        const user = await requireUser();
        if (!['ADMIN', 'OPS'].includes(user.role)) {
            return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
        }

        const body = await request.json();
        const { did, source_type, call_flow_name, queue_name } = body;

        if (!did || !source_type) {
            return NextResponse.json({ ok: false, error: 'DID and source_type are required' }, { status: 400 });
        }

        await client.query('BEGIN');

        // Normalize DID
        const digits = did.replace(/\D/g, '');
        const normalizedDid = digits.length === 10 ? `1${digits}` : digits;

        // Determine registry fields
        let includeInPaidMediaCpa = false;
        let includeInAgentActivity = true;
        let includeInCloseRate = false;
        let costModel = 'ZERO_COST';
        let ownerType = 'INTERNAL';

        if (source_type === 'PAID_MEDIA_GOOGLE_ADS') {
            includeInPaidMediaCpa = true;
            includeInCloseRate = true;
            costModel = 'GOOGLE_ADS';
            ownerType = 'META_COAST';
        } else if (source_type === 'PAID_MEDIA_OTHER') {
            includeInPaidMediaCpa = true;
            includeInCloseRate = true;
            costModel = 'MANUAL_COST';
            ownerType = 'META_COAST';
        } else if (source_type === 'VENDOR_LEAD') {
            includeInPaidMediaCpa = true;
            includeInCloseRate = true;
            costModel = 'VENDOR_INVOICE';
            ownerType = 'EXTERNAL_VENDOR';
        } else if (source_type === 'DOWNLINE_OWNED') {
            includeInPaidMediaCpa = false;
            includeInCloseRate = true;
            costModel = 'ZERO_COST';
            ownerType = 'DOWNLINE_AGENCY';
        } else if (source_type === 'DIRECT_AGENT') {
            includeInPaidMediaCpa = false;
            includeInCloseRate = true;
            costModel = 'ZERO_COST';
            ownerType = 'AGENT';
        } else if (source_type === 'INTERNAL_MCF') {
            includeInPaidMediaCpa = false;
            includeInCloseRate = false;
            costModel = 'ZERO_COST';
            ownerType = 'INTERNAL';
        }

        // Insert into call_source_registry
        const registryRes = await client.query(`
            INSERT INTO call_source_registry (
                source_name, source_type, source_system, did_number_normalized, did_number_e164, did_label, 
                call_flow_name, queue_name, owner_type, cost_model, 
                include_in_paid_media_cpa, include_in_agent_activity, include_in_close_rate, effective_start_date
            ) VALUES (
                $1, $2, 'Nextiva / Manual', $3, $4, $5, 
                $6, $7, $8, $9, 
                $10, $11, $12, NOW()
            ) ON CONFLICT (did_number_normalized) DO UPDATE SET
                source_type = EXCLUDED.source_type,
                owner_type = EXCLUDED.owner_type,
                cost_model = EXCLUDED.cost_model,
                include_in_paid_media_cpa = EXCLUDED.include_in_paid_media_cpa,
                include_in_agent_activity = EXCLUDED.include_in_agent_activity,
                include_in_close_rate = EXCLUDED.include_in_close_rate,
                updated_at = NOW()
            RETURNING id
        `, [
            call_flow_name || `Manual DID ${normalizedDid}`,
            source_type,
            normalizedDid,
            `1${digits}`,
            `DID - ${call_flow_name || 'Manual'} - ${normalizedDid}`,
            call_flow_name || null,
            queue_name || null,
            ownerType,
            costModel,
            includeInPaidMediaCpa,
            includeInAgentActivity,
            includeInCloseRate
        ]);

        const registryId = registryRes.rows[0].id;

        // Update call_facts
        await client.query(`
            UPDATE call_facts 
            SET call_source_registry_id = $1, 
                source_type = $2,
                needs_review = CASE WHEN agent_id IS NULL THEN true ELSE false END
            WHERE to_did_normalized = $3 OR to_did_normalized = $4
        `, [registryId, source_type, normalizedDid, digits]);

        await client.query('COMMIT');
        return NextResponse.json({ ok: true, registryId });
    } catch (e: any) {
        await client.query('ROLLBACK');
        console.error('Error in classify-source endpoint:', e);
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    } finally {
        client.release();
    }
}
