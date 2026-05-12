import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export async function POST(
    req: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const user = await requireUser();
        const { id } = params;
        const body = await req.json();

        // Check comm ownership
        const { rows: current } = await pool.query(`SELECT organization_id, created_by_user_id FROM communications WHERE id = $1`, [id]);
        if (current.length === 0) return NextResponse.json({ ok: false, error: { message: 'Not found' } }, { status: 404 });
        
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            if (current[0].organization_id !== user.organization_id) return NextResponse.json({ ok: false, error: { message: 'Unauthorized' } }, { status: 403 });
            if (user.membership_role === 'ORG_AGENT' && current[0].created_by_user_id !== user.id) return NextResponse.json({ ok: false, error: { message: 'Unauthorized agent' } }, { status: 403 });
        }

        const linkType = body.linked_entity_type;
        const linkId = body.linked_entity_id;

        await pool.query(`
            INSERT INTO communication_links (communication_id, linked_entity_type, linked_entity_id)
            VALUES ($1, $2, $3)
            ON CONFLICT DO NOTHING
        `, [id, linkType, linkId]);

        await pool.query(`
            INSERT INTO system_events (actor_user_id, event_type, entity_type, entity_id, payload)
            VALUES ($1, 'COMMUNICATION_LINKED', 'COMMUNICATION', $2, $3)
        `, [user.id, id, JSON.stringify({ linked_entity_type: linkType, linked_entity_id: linkId })]);

        return NextResponse.json({ ok: true });
    } catch (error: any) {
        console.error('Link Communication Error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 500 });
    }
}

export async function DELETE(
    req: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const user = await requireUser();
        const { id } = params;
        const { searchParams } = new URL(req.url);
        const linkType = searchParams.get('linked_entity_type');
        const linkId = searchParams.get('linked_entity_id');

        // Check comm ownership
        const { rows: current } = await pool.query(`SELECT organization_id, created_by_user_id FROM communications WHERE id = $1`, [id]);
        if (current.length === 0) return NextResponse.json({ ok: false, error: { message: 'Not found' } }, { status: 404 });

        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            if (current[0].organization_id !== user.organization_id) return NextResponse.json({ ok: false, error: { message: 'Unauthorized' } }, { status: 403 });
            if (user.membership_role === 'ORG_AGENT' && current[0].created_by_user_id !== user.id) return NextResponse.json({ ok: false, error: { message: 'Unauthorized agent' } }, { status: 403 });
        }

        await pool.query(`
            DELETE FROM communication_links 
            WHERE communication_id = $1 AND linked_entity_type = $2 AND linked_entity_id = $3
        `, [id, linkType, linkId]);

        return NextResponse.json({ ok: true });
    } catch (error: any) {
        console.error('Unlink Communication Error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 500 });
    }
}
