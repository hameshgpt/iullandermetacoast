import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export async function GET(req: NextRequest) {
    try {
        const user = await requireUser();
        const { searchParams } = new URL(req.url);

        let orgId: string | null = user.organization_id!;
        if ((user.role === 'ADMIN' || user.role === 'OPS') && searchParams.has('organization_id')) {
            orgId = searchParams.get('organization_id');
        } else if (user.role === 'ADMIN' || user.role === 'OPS') {
            orgId = null; // Global
        }

        const { rows } = await pool.query(`
            SELECT * FROM automation_rules
            WHERE ($1::uuid IS NULL OR organization_id = $1::uuid)
            ORDER BY priority ASC, created_at DESC
        `, [orgId]);

        return NextResponse.json({ ok: true, data: rows });
    } catch (error: any) {
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS' && user.membership_role !== 'ORG_OWNER' && user.membership_role !== 'ORG_ADMIN') {
            return NextResponse.json({ ok: false, error: { message: 'Unauthorized to manage automations.' } }, { status: 403 });
        }

        const body = await req.json();

        let orgId: string | null = user.organization_id!;
        if ((user.role === 'ADMIN' || user.role === 'OPS') && body.is_global) {
            orgId = null;
        }

        const { rows } = await pool.query(`
            INSERT INTO automation_rules (organization_id, name, description, trigger_type, entity_type, is_active, priority, conditions, actions, created_by_user_id)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            RETURNING *
        `, [orgId, body.name, body.description, body.trigger_type, body.entity_type, body.is_active ?? true, body.priority || 100, JSON.stringify(body.conditions || []), JSON.stringify(body.actions || []), user.id]);

        return NextResponse.json({ ok: true, data: rows[0] });
    } catch (error: any) {
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 400 });
    }
}
