import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { createDocumentRecord, searchDocuments } from '@/lib/services/document.service';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
    try {
        const user = await requireUser();
        
        // ORG_AGENT cannot broad-browse the vault
        if (user.membership_role === 'ORG_AGENT' && user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Agents cannot browse the global vault. Access documents via linked entities.' } }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);
        const q = searchParams.get('q') || undefined;
        const type = searchParams.get('document_type') || undefined;
        const limit = parseInt(searchParams.get('limit') || '50', 10);
        const offset = parseInt(searchParams.get('offset') || '0', 10);

        // Require org_id for non-admins. Admins get global by default if no filter passed.
        let orgId: string | undefined = user.organization_id!;
        if (user.role === 'ADMIN' || user.role === 'OPS') {
            orgId = searchParams.get('organization_id') || undefined;
        }

        const results = await searchDocuments(orgId, { q, type, limit, offset });

        return NextResponse.json({ ok: true, ...results });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    try {
        const user = await requireUser();
        const body = await req.json();

        // Agents can upload, but they must link it immediately via the UI
        const orgId = (user.role === 'ADMIN' || user.role === 'OPS') && body.organization_id 
            ? body.organization_id 
            : user.organization_id!;

        const doc = await createDocumentRecord({
            organization_id: orgId,
            uploaded_by: user.id,
            storage_key: body.storage_key,
            file_url: body.file_url,
            file_name: body.file_name,
            file_extension: body.file_extension,
            mime_type: body.mime_type,
            file_size_bytes: body.file_size_bytes,
            document_type: body.document_type,
            title: body.title,
            description: body.description,
            source: body.source,
            content_hash: body.content_hash
        }, user.id);

        return NextResponse.json({ ok: true, data: doc });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}