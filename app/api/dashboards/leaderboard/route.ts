import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import { getLiveLeaderboard, LivePeriod } from '@/lib/repositories/leaderboards.repo';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
    try {
        const user = await requireUser();
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const url = new URL(req.url);
        const periodParam = url.searchParams.get('period') || 'WEEK';
        
        const validPeriods = ['DAY', 'WEEK', 'MONTH', 'ALL_TIME'];
        const period: LivePeriod = validPeriods.includes(periodParam) ? (periodParam as LivePeriod) : 'WEEK';

        // Resolve Scoped Organization
        let scopedOrganizationId: string | undefined = undefined;
        if (user.membership_role === 'ORG_OWNER' || user.membership_role === 'ORG_ADMIN' || user.membership_role === 'ORG_MANAGER') {
            scopedOrganizationId = user.organization_id;
        } else if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            scopedOrganizationId = user.organization_id; // Fallback
        } else if (['ADMIN', 'OPS'].includes(user.role)) {
            const orgParam = url.searchParams.get('organizationId');
            if (orgParam) {
                scopedOrganizationId = orgParam;
            }
        }

        const client = await pool.connect();
        try {
            const leaderboardPayload = await getLiveLeaderboard(client, period, user.id, scopedOrganizationId);
            return NextResponse.json(leaderboardPayload);
        } finally {
            client.release();
        }
    } catch (e: any) {
        console.error('Leaderboard Engine Error:', e);
        return NextResponse.json({ error: e.message || "Failed to fetch live leaderboard" }, { status: 500 });
    }
}
