const fs = require('fs');
const path = require('path');

function createRoute(filePath, rbacCode, serviceCall) {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    
    const content = `import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ManagementAnalyticsService } from '@/lib/services/management-analytics.service';

export async function GET(req: Request) {
    try {
        ${rbacCode}

        const { searchParams } = new URL(req.url);
        const filters = {
            organization_id: searchParams.get('organization_id') || undefined,
            agent_id: searchParams.get('agent_id') || undefined,
            date_from: searchParams.get('date_from') || undefined,
            date_to: searchParams.get('date_to') || undefined,
        };

        const data = await ManagementAnalyticsService.${serviceCall}(user, filters);
        return NextResponse.json({ ok: true, data });
    } catch (error: any) {
        console.error('Analytics Route Error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 500 });
    }
}
`;
    fs.writeFileSync(filePath, content);
}

const adminRbac = `const user = await requireUser();
        if (!user || (user.role !== 'ADMIN' && user.role !== 'OPS')) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden: Admin/Ops only' } }, { status: 403 });
        }`;

const agencyRbac = `const user = await requireUser();
        if (!user || user.membership_role === 'ORG_AGENT' || (!['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'].includes(user.membership_role || '') && !['ADMIN', 'OPS'].includes(user.role || ''))) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden: Agents cannot access management analytics' } }, { status: 403 });
        }`;

const routes = [
    ['app/api/admin/analytics/overview/route.ts', adminRbac, 'getExecutiveOverview'],
    ['app/api/admin/analytics/pipeline/route.ts', adminRbac, 'getPipelineForecast'],
    ['app/api/admin/analytics/aging/route.ts', adminRbac, 'getCaseAgingSummary'],
    ['app/api/admin/analytics/risk/route.ts', adminRbac, 'getRiskQueue'],
    ['app/api/admin/analytics/capacity/route.ts', adminRbac, 'getCapacitySummary'],
    ['app/api/admin/analytics/cash/route.ts', adminRbac, 'getCashVisibilitySummary'],
    ['app/api/admin/analytics/agencies/route.ts', adminRbac, 'getAgencyRollup'],
    
    ['app/api/agency/analytics/overview/route.ts', agencyRbac, 'getExecutiveOverview'],
    ['app/api/agency/analytics/pipeline/route.ts', agencyRbac, 'getPipelineForecast'],
    ['app/api/agency/analytics/aging/route.ts', agencyRbac, 'getCaseAgingSummary'],
    ['app/api/agency/analytics/capacity/route.ts', agencyRbac, 'getCapacitySummary'],
    ['app/api/agency/analytics/cash/route.ts', agencyRbac, 'getCashVisibilitySummary'],
];

for (const [file, rbac, call] of routes) {
    createRoute(file, rbac, call);
}
console.log('API routes generated successfully');
