import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { getDocumentDetail, archiveDocument } from '@/lib/services/document.service';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        
        // Determine allowed org scope
        // For now, if you have the ID, you can view it IF it belongs to your org
        const doc = await getDocumentDetail(params.id, user.role === 'ADMIN' || user.role === 'OPS' ? (user.organization_id || '') /* Admin bypass handled below */ : user.organization_id!);
        
        if (!doc) {
            // Check if admin bypass
            if (user.role === 'ADMIN' || user.role === 'OPS') {
                 const { pool } = await import('@/lib/db/pool');
                 const { rows } = await pool.query(`SELECT d.*, u.first_name as uploader_first, u.last_name as uploader_last FROM documents d JOIN users u ON d.uploaded_by = u.id WHERE d.id = $1`, [params.id]);
                 if (rows.length) return NextResponse.json({ ok: true, data: rows[0] });
            }
            return NextResponse.json({ ok: false, error: { message: 'Document not found or access denied.' } }, { status: 404 });
        }

        return NextResponse.json({ ok: true, data: doc });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        const body = await req.json();

        // ORG_AGENTs cannot archive documents
        if (user.membership_role === 'ORG_AGENT' && user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Agents cannot archive documents.' } }, { status: 403 });
        }

        if (body.action === 'ARCHIVE') {
             const doc = await archiveDocument(params.id, user.id, user.organization_id!);
             return NextResponse.json({ ok: true, data: doc });
        }

        return NextResponse.json({ ok: false, error: { message: 'Unknown action' } }, { status: 400 });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
