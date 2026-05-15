const fs = require('fs');
const path = require('path');

const adminRoutes = [
    { path: 'app/api/admin/executive/overview/route.ts', method: 'getExecutiveOverview' },
    { path: 'app/api/admin/executive/trends/route.ts', method: 'getTrendSeries' },
    { path: 'app/api/admin/executive/agencies/route.ts', method: 'getAgencyBenchmarks' },
    { path: 'app/api/admin/executive/managers/route.ts', method: 'getManagerBenchmarks' },
    { path: 'app/api/admin/executive/producers/route.ts', method: 'getProducerBenchmarks' },
    { path: 'app/api/admin/executive/benchmarks/route.ts', method: 'getAgencyBenchmarks' },
    { path: 'app/api/admin/executive/concentration/route.ts', method: 'getConcentrationRisk' },
    { path: 'app/api/admin/executive/cohorts/route.ts', method: 'getCohortEconomics' },
];

const agencyRoutes = [
    { path: 'app/api/agency/executive/overview/route.ts', method: 'getExecutiveOverview' },
    { path: 'app/api/agency/executive/trends/route.ts', method: 'getTrendSeries' },
    { path: 'app/api/agency/executive/producers/route.ts', method: 'getProducerBenchmarks' },
    { path: 'app/api/agency/executive/managers/route.ts', method: 'getManagerBenchmarks' },
    { path: 'app/api/agency/executive/benchmarks/route.ts', method: 'getProducerBenchmarks' },
    { path: 'app/api/agency/executive/concentration/route.ts', method: 'getConcentrationRisk' },
    { path: 'app/api/agency/executive/cohorts/route.ts', method: 'getCohortEconomics' },
];

const generateRoute = (r, scope) => {
    const roleCheck = scope === 'GLOBAL' 
        ? "if (user.role !== 'ADMIN' && user.role !== 'OPS') return NextResponse.json({ ok: false }, { status: 403 });"
        : "if (!['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'].includes(user.membership_role || '')) return NextResponse.json({ ok: false }, { status: 403 });";
    
    return `import { NextResponse } from 'next/server';
import { withDbSession } from '@/lib/db/with-db-session';
import { ExecutiveCommandCenterService } from '@/lib/services/executive-command-center.service';

export const GET = withDbSession(async (request, { user }) => {
    try {
        ${roleCheck}
        const { searchParams } = new URL(request.url);
        const filters = Object.fromEntries(searchParams.entries());
        const data = await ExecutiveCommandCenterService.${r.method}(user, filters, '${scope === 'GLOBAL' ? 'GLOBAL' : 'ORG_DOWNLINE'}');
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        console.error(e);
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    }
});
`;
}

[...adminRoutes, ...agencyRoutes].forEach(r => {
    const fullPath = path.join(__dirname, r.path);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    const isGlobal = r.path.includes('admin/');
    fs.writeFileSync(fullPath, generateRoute(r, isGlobal ? 'GLOBAL' : 'ORG_DOWNLINE'));
});

console.log("Generated API Routes");
