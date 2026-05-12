import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { BookIntelligenceAlertsService } from '@/lib/services/book-intelligence-alerts.service';

export async function GET(request: Request) {
    try {
        const user = await requireUser();
        const { searchParams } = new URL(request.url);

        const scopeTypeStr = searchParams.get('scope_type') || 'GLOBAL';
        const validScopeTypes = ['GLOBAL', 'ORG_DOWNLINE', 'MANAGER_DOWNLINE', 'SELF_ONLY'];
        const scopeType = validScopeTypes.includes(scopeTypeStr) ? (scopeTypeStr as any) : 'GLOBAL';

        const statuses = searchParams.getAll('statuses[]');
        const severity = searchParams.get('severity') || undefined;
        const organization_id = searchParams.get('organization_id') || undefined;
        const target_user_id = searchParams.get('target_user_id') || undefined;
        const carrier_id = searchParams.get('carrier_id') || undefined;
        const inner_scope_type = searchParams.get('inner_scope_type') || undefined;

        const isValidUUID = (id: string | undefined) => {
            if (!id) return true;
            return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
        };

        if (!isValidUUID(organization_id)) return NextResponse.json({ ok: false, error: { message: 'Invalid organization_id' } }, { status: 400 });
        if (!isValidUUID(target_user_id)) return NextResponse.json({ ok: false, error: { message: 'Invalid target_user_id' } }, { status: 400 });
        if (!isValidUUID(carrier_id)) return NextResponse.json({ ok: false, error: { message: 'Invalid carrier_id' } }, { status: 400 });

        const filters = {
            statuses: statuses.length > 0 ? statuses : undefined,
            severity,
            organization_id,
            target_user_id,
            carrier_id,
            scope_type: inner_scope_type
        };

        const alerts = await BookIntelligenceAlertsService.getAlertsForUser(user as any, scopeType, filters);
        return NextResponse.json({ ok: true, data: alerts });
    } catch (e: any) {
        console.error('GET /api/book/alerts Error', e);
        if (e.code === '22P02') {
            return NextResponse.json({ ok: false, error: { message: 'Invalid UUID syntax in request' } }, { status: 400 });
        }
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: e.message === 'Unauthorized' ? 401 : 500 });
    }
}
