import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        if (!['ADMIN', 'OPS'].includes(user.role)) {
            return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
        }

        // Fetch call facts that need review (unmatched carrier or unmatched agent or membership conflict)
        const { rows } = await pool.query(`
            SELECT cf.id, cf.call_date, cf.call_start_time, cf.from_phone_normalized,
                   cf.to_did_normalized, cf.carrier_name, cf.agent_name_raw,
                   cf.confidence, cf.needs_review, cf.duration_seconds,
                   c.name as resolved_carrier, u.first_name || ' ' || u.last_name as resolved_agent,
                   cf.agent_id, cf.organization_id
            FROM call_facts cf
            LEFT JOIN carriers c ON c.id = cf.carrier_id
            LEFT JOIN users u ON u.id = cf.agent_id
            WHERE cf.needs_review = true OR cf.agent_id IS NULL OR cf.organization_id IS NULL
            ORDER BY cf.call_start_time DESC
            LIMIT 100
        `);

        return NextResponse.json({ ok: true, data: rows });
    } catch (e: any) {
        console.error('Call Report Unmatched GET error:', e);
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const user = await requireUser();
        if (!['ADMIN', 'OPS'].includes(user.role)) {
            return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
        }

        const body = await request.json();
        const { aliasName, userId, organizationId, phoneOrExtension } = body;

        if (!aliasName || !userId) {
            return NextResponse.json({ ok: false, error: 'aliasName and userId are required' }, { status: 400 });
        }

        // Resolve active organization membership of user to verify target organizationId
        const { rows: membershipRows } = await pool.query(`
            SELECT organization_id 
            FROM organization_memberships 
            WHERE user_id = $1 AND is_active = true AND is_primary = true
        `, [userId]);

        const resolvedOrgId = organizationId || (membershipRows.length === 1 ? membershipRows[0].organization_id : null);

        if (!resolvedOrgId) {
            return NextResponse.json({ ok: false, error: 'Target user has no active organization membership. Cannot resolve organization mapping.' }, { status: 400 });
        }

        await pool.query('BEGIN');

        // Insert into agent_dialer_aliases
        const aliasRes = await pool.query(`
            INSERT INTO agent_dialer_aliases (
                user_id, organization_id, source_system, alias_name, phone_or_extension,
                is_active, created_by_user_id, updated_by_user_id
            ) VALUES ($1, $2, 'Nextiva / Dialer', $3, $4, true, $5, $5)
            ON CONFLICT (alias_name) DO UPDATE 
            SET user_id = EXCLUDED.user_id, organization_id = EXCLUDED.organization_id, updated_by_user_id = EXCLUDED.updated_by_user_id, updated_at = NOW()
            RETURNING id
        `, [userId, resolvedOrgId, aliasName, phoneOrExtension || null, user.id]);

        // Reprocess facts matching this alias_name
        console.log(`Reprocessing call facts matching alias: ${aliasName}...`);
        
        // Match user's reports_to_user_id (manager_id)
        const reportsToRes = await pool.query(`
            SELECT reports_to_user_id 
            FROM organization_memberships 
            WHERE user_id = $1 AND is_active = true AND is_primary = true
        `, [userId]);
        const managerId = reportsToRes.rows[0]?.reports_to_user_id || null;

        await pool.query(`
            UPDATE call_facts 
            SET agent_id = $1, organization_id = $2, manager_id = $3,
                agent_match_method = 'ALIAS_MATCH', confidence = 'HIGH',
                needs_review = CASE WHEN carrier_id IS NULL THEN true ELSE false END
            WHERE agent_name_raw ILIKE $4 OR from_phone_normalized = $5
        `, [userId, resolvedOrgId, managerId, aliasName, phoneOrExtension || '']);

        await pool.query('COMMIT');

        return NextResponse.json({ ok: true, data: aliasRes.rows[0], message: 'Alias created successfully and matching call facts reprocessed.' });
    } catch (e: any) {
        await pool.query('ROLLBACK');
        console.error('Call Report Unmatched POST error:', e);
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    }
}
