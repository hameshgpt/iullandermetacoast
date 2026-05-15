const fs = require('fs');
const path = require('path');

const adminRoutes = {
    'overview': "await PerformanceScorecardService.getPerformanceOverview(user, filters, 'GLOBAL', windowType as WindowType);",
    'producers': "await PerformanceScorecardService.getProducerScorecards(user, filters, 'GLOBAL', windowType as WindowType);",
    'managers': "await PerformanceScorecardService.getManagerScorecards(user, filters, 'GLOBAL', windowType as WindowType);",
    'agencies': "await PerformanceScorecardService.getAgencyScorecards(user, filters, 'GLOBAL', windowType as WindowType);",
    'underperformance': "await PerformanceScorecardService.getUnderperformanceQueue(user, filters, 'GLOBAL', windowType as WindowType);"
};

const agencyRoutes = {
    'overview': "await PerformanceScorecardService.getPerformanceOverview(user, filters, 'ORG_DOWNLINE', windowType as WindowType);",
    'producers': "await PerformanceScorecardService.getProducerScorecards(user, filters, 'ORG_DOWNLINE', windowType as WindowType);",
    'managers': "await PerformanceScorecardService.getManagerScorecards(user, filters, 'ORG_DOWNLINE', windowType as WindowType);",
    'underperformance': "await PerformanceScorecardService.getUnderperformanceQueue(user, filters, 'ORG_DOWNLINE', windowType as WindowType);"
};

function createRouteFiles(basePath, routesMap, roleCheck) {
    for (const [routePath, serviceCall] of Object.entries(routesMap)) {
        const fullPath = path.join(__dirname, 'app/api', basePath, 'performance', routePath, 'route.ts');
        fs.mkdirSync(path.dirname(fullPath), { recursive: true });
        
        const content = `import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { PerformanceScorecardService, WindowType } from '@/lib/services/performance-scorecard.service';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        ${roleCheck}
        
        const { searchParams } = new URL(request.url);
        const filters = { 
            status: searchParams.get('status'), 
            agent_id: searchParams.get('agent_id'),
            manager_id: searchParams.get('manager_id'),
            organization_id: searchParams.get('organization_id')
        };
        const windowType = searchParams.get('window_type') || 'MTD';
        
        const data = ${serviceCall}
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: e.message === 'Forbidden' ? 403 : 500 });
    }
}
`;
        fs.writeFileSync(fullPath, content);
        console.log(`Created ${fullPath}`);
    }
}

createRouteFiles('admin', adminRoutes, `if (user.role !== 'ADMIN' && user.role !== 'OPS') return NextResponse.json({ ok: false }, { status: 403 });`);
createRouteFiles('agency', agencyRoutes, `if (user.membership_role !== 'ORG_OWNER' && user.membership_role !== 'ORG_ADMIN' && user.membership_role !== 'ORG_MANAGER') return NextResponse.json({ ok: false }, { status: 403 });`);

// Create detail route for Admin
fs.mkdirSync(path.join(__dirname, 'app/api/admin/performance/producers/[id]'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'app/api/admin/performance/producers/[id]/route.ts'), `import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { PerformanceScorecardService, WindowType } from '@/lib/services/performance-scorecard.service';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') return NextResponse.json({ ok: false }, { status: 403 });
        const { searchParams } = new URL(request.url);
        const windowType = searchParams.get('window_type') || 'MTD';
        const data = await PerformanceScorecardService.getProducerScorecardDetail(user, params.id, {}, windowType as WindowType);
        if (!data) return NextResponse.json({ ok: false }, { status: 404 });
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}`);

// Create detail route for Agency
fs.mkdirSync(path.join(__dirname, 'app/api/agency/performance/producers/[id]'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'app/api/agency/performance/producers/[id]/route.ts'), `import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { PerformanceScorecardService, WindowType } from '@/lib/services/performance-scorecard.service';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (user.membership_role !== 'ORG_OWNER' && user.membership_role !== 'ORG_ADMIN' && user.membership_role !== 'ORG_MANAGER') return NextResponse.json({ ok: false }, { status: 403 });
        const { searchParams } = new URL(request.url);
        const windowType = searchParams.get('window_type') || 'MTD';
        
        // Ensure they have access to this producer by fetching the whole downline list and verifying existence
        const producers = await PerformanceScorecardService.getProducerScorecards(user, {}, 'ORG_DOWNLINE', windowType as WindowType);
        const data = producers.find(p => p.grouping_id === params.id);
        
        if (!data) return NextResponse.json({ ok: false }, { status: 404 });
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}`);

// Create Standards Routes
fs.mkdirSync(path.join(__dirname, 'app/api/admin/performance/standards'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'app/api/admin/performance/standards/route.ts'), `import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { PerformanceScorecardService } from '@/lib/services/performance-scorecard.service';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        const data = await PerformanceScorecardService.listPerformanceStandardSets(user);
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const user = await requireUser();
        const payload = await request.json();
        const data = await PerformanceScorecardService.createPerformanceStandardSet(user, payload);
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}`);

console.log("All routes created.");
