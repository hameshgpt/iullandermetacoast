import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ManagementAnalyticsService } from '@/lib/services/management-analytics.service';

export async function GET(req: Request) {
    try {
        const user = await requireUser();
        if (!user || user.membership_role === 'ORG_AGENT' || (!['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'].includes(user.membership_role || '') && !['ADMIN', 'OPS'].includes(user.role || ''))) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden: Agents cannot access management analytics' } }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);
        const filters = {
            organization_id: searchParams.get('organization_id') || undefined,
            agent_id: searchParams.get('agent_id') || undefined,
            date_from: searchParams.get('date_from') || undefined,
            date_to: searchParams.get('date_to') || undefined,
            carrier_status_normalized: searchParams.get('carrier_status_normalized') || undefined,
            needs_agent_action: searchParams.get('needs_agent_action') || undefined,
            needs_ops_action: searchParams.get('needs_ops_action') || undefined,
            stale_only: searchParams.get('stale_only') || undefined,
            open_requirements_only: searchParams.get('open_requirements_only') || undefined,
            payout_status: searchParams.get('payout_status') || undefined,
        };

        const data = await ManagementAnalyticsService.getCashVisibilitySummary(user, filters);
        return NextResponse.json({ ok: true, data });
    } catch (error: any) {
        console.error('Analytics Route Error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: error.statusCode || 500 });
    }
}
