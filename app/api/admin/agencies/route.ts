import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        if (!['ADMIN', 'OPS'].includes(user.role)) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden', code: 'FORBIDDEN' } }, { status: 403 });
        }

        const client = await pool.connect();
        try {
            const { rows } = await client.query(`
                SELECT 
                    o.id,
                    o.name,
                    o.legal_name,
                    o.org_type,
                    o.parent_organization_id,
                    o.owner_user_id,
                    o.is_active,
                    o.created_at,
                    p.name as parent_name,
                    u.first_name as owner_first,
                    u.last_name as owner_last
                FROM organizations o
                LEFT JOIN organizations p ON o.parent_organization_id = p.id
                LEFT JOIN users u ON o.owner_user_id = u.id
                WHERE o.name NOT LIKE 'DELETED_%' AND o.name NOT ILIKE '%Test%' AND o.name NOT ILIKE '%testerduski%' AND o.name NOT ILIKE 'Phase %' AND o.is_active = true AND o.org_type != 'MASTER_AGENCY'
                ORDER BY o.created_at DESC
            `);
            
            return NextResponse.json({ ok: true, agencies: rows });
        } finally {
            client.release();
        }
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const user = await requireUser();
        if (!['ADMIN', 'OPS'].includes(user.role)) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden', code: 'FORBIDDEN' } }, { status: 403 });
        }

        const body = await request.json();
        const { name, legal_name, org_type, parent_organization_id, owner_user_id } = body;

        if (!name || !org_type) {
            return NextResponse.json({ ok: false, error: { message: 'Name and Type are required' } }, { status: 400 });
        }

        const client = await pool.connect();
        try {
            const { rows } = await client.query(`
                INSERT INTO organizations (name, legal_name, org_type, parent_organization_id, owner_user_id)
                VALUES ($1, $2, $3, $4, $5)
                RETURNING *
            `, [name, legal_name || null, org_type, parent_organization_id || null, owner_user_id || null]);
            
            return NextResponse.json({ ok: true, agency: rows[0] });
        } finally {
            client.release();
        }
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
