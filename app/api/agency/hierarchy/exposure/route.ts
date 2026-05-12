import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { HierarchyRollupService } from '@/lib/services/hierarchy-rollup.service';

export async function GET(request: Request) {
    try {
        const user = await requireUser();
        const userRoleStr = (user.role || '').toUpperCase();
        const memRoleStr = ((user as any).membership_role || '').toUpperCase();
        
        if (!['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'].includes(memRoleStr) && !['OWNER', 'MANAGER', 'ADMIN', 'OPS'].includes(userRoleStr)) { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }); }

        const { searchParams } = new URL(request.url);
        const data = await HierarchyRollupService.getChargebackExposure(user, Object.fromEntries(searchParams), memRoleStr === 'ORG_MANAGER' ? 'MANAGER_DOWNLINE' : 'ORG_DOWNLINE');
        
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: e.status || 500 });
    }
}
