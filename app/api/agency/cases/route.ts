import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { CaseCommandCenterService, CaseCommandCenterFilters } from '@/lib/services/case-command-center.service';

export async function GET(req: Request) {
    try {
        const user = await requireUser();
        if (!user) return NextResponse.json({ ok: false, error: { message: 'Unauthorized natively' } }, { status: 401 });

        if (!['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'].includes(user.membership_role || '')) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden: Requires Agency Manager/Admin role' } }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);
        
        const filters: CaseCommandCenterFilters = {
            limit: parseInt(searchParams.get('limit') || '50', 10),
            offset: parseInt(searchParams.get('offset') || '0', 10),
            status: searchParams.get('status') || undefined,
            carrier_status_normalized: searchParams.get('carrier_status_normalized') || undefined,
            needs_agent_action: searchParams.has('needs_agent_action') ? searchParams.get('needs_agent_action') === 'true' : undefined,
            needs_ops_action: searchParams.has('needs_ops_action') ? searchParams.get('needs_ops_action') === 'true' : undefined,
            has_open_requirements: searchParams.has('has_open_requirements') ? searchParams.get('has_open_requirements') === 'true' : undefined,
            agent_id: searchParams.get('agent_id') || undefined,
            search: searchParams.get('search') || undefined
        };

        const result = await CaseCommandCenterService.listCasesForUser(user, filters);
        return NextResponse.json({ ok: true, data: result });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
