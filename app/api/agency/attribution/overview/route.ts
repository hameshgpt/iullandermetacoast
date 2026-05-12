import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { AttributionTruthService } from '@/lib/services/attribution-truth.service';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        const userRoleStr = (user.role || '').toUpperCase();
        const memRoleStr = ((user as any).membership_role || '').toUpperCase();
        
        if (!['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'].includes(memRoleStr) && !['OWNER', 'MANAGER', 'ADMIN', 'OPS'].includes(userRoleStr)) {
            return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
        }
        
        const scope = memRoleStr === 'ORG_MANAGER' ? 'MANAGER_DOWNLINE' : 'ORG_DOWNLINE';
        
        const { searchParams } = new URL(request.url);
        const data = await AttributionTruthService.getAttributionOverview(user, Object.fromEntries(searchParams), scope);
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    }
}
