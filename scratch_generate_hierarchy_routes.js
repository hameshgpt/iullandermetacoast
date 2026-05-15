const fs = require('fs');
const path = require('path');

const adminRoutes = [
    { name: 'overview', method: 'getHierarchyOverview' },
    { name: 'agents', method: 'getProducerEconomics' },
    { name: 'managers', method: 'getManagerRollups' },
    { name: 'agencies', method: 'getAgencyRollups' },
    { name: 'carriers', method: 'getCarrierRollups' },
    { name: 'override', method: 'getOverrideEconomics' },
    { name: 'exposure', method: 'getChargebackExposure' }
];

const agencyRoutes = [
    { name: 'overview', method: 'getHierarchyOverview' },
    { name: 'agents', method: 'getProducerEconomics' },
    { name: 'managers', method: 'getManagerRollups' },
    { name: 'override', method: 'getOverrideEconomics' },
    { name: 'exposure', method: 'getChargebackExposure' }
];

function generateRoute(role, route) {
    const isAdmin = role === 'admin';
    const roleCheck = isAdmin 
        ? `if (!['ADMIN', 'OPS'].includes(userRoleStr)) { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }); }`
        : `if (!['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'].includes(memRoleStr) && !['OWNER', 'MANAGER', 'ADMIN', 'OPS'].includes(userRoleStr)) { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }); }`;

    const scopeType = isAdmin ? "'GLOBAL'" : "memRoleStr === 'ORG_MANAGER' ? 'MANAGER_DOWNLINE' : 'ORG_DOWNLINE'";

    return `import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { HierarchyRollupService } from '@/lib/services/hierarchy-rollup.service';

export async function GET(request: Request) {
    try {
        const user = await requireUser();
        const userRoleStr = (user.role || '').toUpperCase();
        ${!isAdmin ? `const memRoleStr = ((user as any).membership_role || '').toUpperCase();` : ''}
        
        ${roleCheck}

        const { searchParams } = new URL(request.url);
        const data = await HierarchyRollupService.${route.method}(user, Object.fromEntries(searchParams), ${scopeType});
        
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: e.status || 500 });
    }
}
`;
}

for (const r of adminRoutes) {
    const dir = path.join(__dirname, 'app/api/admin/hierarchy', r.name);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'route.ts'), generateRoute('admin', r));
}

for (const r of agencyRoutes) {
    const dir = path.join(__dirname, 'app/api/agency/hierarchy', r.name);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'route.ts'), generateRoute('agency', r));
}

console.log('Routes generated successfully.');
