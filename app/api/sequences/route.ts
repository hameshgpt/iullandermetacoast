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
            SELECT * FROM workflow_sequences
            WHERE ($1::uuid IS NULL OR organization_id = $1::uuid)
            ORDER BY created_at DESC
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
            return NextResponse.json({ ok: false, error: { message: 'Unauthorized to manage sequences.' } }, { status: 403 });
        }

        const body = await req.json();

        let orgId: string | null = user.organization_id!;
        if ((user.role === 'ADMIN' || user.role === 'OPS') && body.is_global) {
            orgId = null;
        }

        const { rows } = await pool.query(`
            INSERT INTO workflow_sequences (organization_id, name, sequence_type, is_active, created_by_user_id)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING *
        `, [orgId, body.name, body.sequence_type, body.is_active ?? true, user.id]);

        return NextResponse.json({ ok: true, data: rows[0] });
    } catch (error: any) {
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 400 });
    }
}
