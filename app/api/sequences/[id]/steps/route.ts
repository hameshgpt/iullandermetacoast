import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        
        // Basic read access permitted for org members to view sequence structures if needed
        const { rows: seq } = await pool.query(`SELECT organization_id FROM workflow_sequences WHERE id = $1`, [params.id]);
        if (seq.length === 0) return NextResponse.json({ ok: false, error: { message: 'Not found' } }, { status: 404 });
        if (seq[0].organization_id !== null && seq[0].organization_id !== user.organization_id && user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Unauthorized org access.' } }, { status: 403 });
        }

        const { rows } = await pool.query(`
            SELECT * FROM workflow_sequence_steps
            WHERE sequence_id = $1
            ORDER BY step_order ASC
        `, [params.id]);

        return NextResponse.json({ ok: true, data: rows });
    } catch (error: any) {
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 500 });
    }
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS' && user.membership_role !== 'ORG_OWNER' && user.membership_role !== 'ORG_ADMIN') {
            return NextResponse.json({ ok: false, error: { message: 'Unauthorized to manage sequence steps.' } }, { status: 403 });
        }

        const { rows: seq } = await pool.query(`SELECT organization_id FROM workflow_sequences WHERE id = $1`, [params.id]);
        if (seq.length === 0) return NextResponse.json({ ok: false, error: { message: 'Not found' } }, { status: 404 });
        if (seq[0].organization_id !== null && seq[0].organization_id !== user.organization_id && user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Unauthorized org access.' } }, { status: 403 });
        }

        const body = await req.json();

        const { rows } = await pool.query(`
            INSERT INTO workflow_sequence_steps (sequence_id, step_order, delay_minutes, action_type, action_payload)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING *
        `, [params.id, body.step_order, body.delay_minutes, body.action_type, JSON.stringify(body.action_payload)]);

        return NextResponse.json({ ok: true, data: rows[0] });
    } catch (error: any) {
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 400 });
    }
}
