import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { getDocumentsByEntity } from '@/lib/services/document.service';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { type: string, id: string } }) {
    try {
        const user = await requireUser();
        // Determine allowed org scope AND entity-level access
        const { verifyEntityAccess } = await import('@/lib/services/entity-access.service');
        const hasAccess = await verifyEntityAccess(params.type, params.id, user);

        if (!hasAccess) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden. You do not have permission to view documents for this entity.' } }, { status: 403 });
        }

        const docs = await getDocumentsByEntity(params.type.toUpperCase(), params.id, user.role === 'ADMIN' || user.role === 'OPS' ? '' : user.organization_id!);

        return NextResponse.json({ ok: true, data: docs });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
