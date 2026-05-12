import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { CommunicationService } from '@/lib/services/communication.service';
import { verifyEntityAccess } from '@/lib/services/entity-access.service';

export async function GET(
    req: NextRequest,
    { params }: { params: { type: string; id: string } }
) {
    try {
        const user = await requireUser();
        const { type, id } = params;

        // Verify they are allowed to see the entity timeline
        const hasAccess = await verifyEntityAccess(type.toUpperCase(), id, user);
        if (!hasAccess) {
            return NextResponse.json({ ok: false, error: { message: 'Unauthorized entity access' } }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);
        const limit = Math.min(Math.max(parseInt(searchParams.get('limit') || '50', 10), 1), 100);
        const offset = Math.max(parseInt(searchParams.get('offset') || '0', 10), 0);

        let orgId: string | null = user.organization_id!;
        if (user.role === 'ADMIN' || user.role === 'OPS') {
            orgId = null; // Global access
        }

        const result = await CommunicationService.getCommunicationsByEntity(
            orgId,
            type.toUpperCase(),
            id,
            limit,
            offset
        );

        const has_more = offset + limit < result.totalCount;

        return NextResponse.json({ 
            ok: true, 
            data: result.data,
            meta: { limit, offset, total_count: result.totalCount, has_more }
        });
    } catch (error: any) {
        console.error('Get Entity Timeline Error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 500 });
    }
}
