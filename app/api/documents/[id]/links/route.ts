import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { linkDocumentToEntity, unlinkDocumentFromEntity } from '@/lib/services/document.service';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        const { linked_entity_type, linked_entity_id } = await req.json();

        // Basic verification that the document belongs to the user's org before linking
        const { pool } = await import('@/lib/db/pool');
        const { rows } = await pool.query('SELECT organization_id FROM documents WHERE id = $1', [params.id]);
        
        if (!rows.length) return NextResponse.json({ ok: false, error: { message: 'Not Found' } }, { status: 404 });
        if (rows[0].organization_id !== user.organization_id && user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden: Cross-organization document linking denied.' } }, { status: 403 });
        }

        // Entity Verification: Verify target entity exists, belongs to org, and caller has permission to touch it
        const { verifyEntityAccess } = await import('@/lib/services/entity-access.service');
        const hasAccess = await verifyEntityAccess(linked_entity_type, linked_entity_id, user);

        if (!hasAccess) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden: Invalid or inaccessible target entity.' } }, { status: 403 });
        }

        const link = await linkDocumentToEntity(params.id, linked_entity_type, linked_entity_id, user.id, rows[0].organization_id);
        
        return NextResponse.json({ ok: true, data: link });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        const { searchParams } = new URL(req.url);
        const linked_entity_type = searchParams.get('linked_entity_type');
        const linked_entity_id = searchParams.get('linked_entity_id');

        if (!linked_entity_type || !linked_entity_id) {
             return NextResponse.json({ ok: false, error: { message: 'Missing type or id' } }, { status: 400 });
        }

        // ORG_AGENTs cannot unlink documents
        if (user.membership_role === 'ORG_AGENT' && user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Agents cannot unlink documents.' } }, { status: 403 });
        }

        // Entity Verification: Verify target entity exists, belongs to org, and caller has permission to touch it
        const { verifyEntityAccess } = await import('@/lib/services/entity-access.service');
        const hasAccess = await verifyEntityAccess(linked_entity_type, linked_entity_id, user);

        if (!hasAccess) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden: Invalid or inaccessible target entity.' } }, { status: 403 });
        }

        const { pool } = await import('@/lib/db/pool');
        const { rows } = await pool.query('SELECT organization_id FROM documents WHERE id = $1', [params.id]);
        if (!rows.length) return NextResponse.json({ ok: false, error: { message: 'Not Found' } }, { status: 404 });

        await unlinkDocumentFromEntity(params.id, linked_entity_type, linked_entity_id, user.id, rows[0].organization_id);
        
        return NextResponse.json({ ok: true });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
