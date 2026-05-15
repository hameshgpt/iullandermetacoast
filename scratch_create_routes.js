const fs = require('fs');
const path = require('path');

const adminRoutes = [
    'overview', 'batches', 'agents', 'managers', 'agencies', 'carriers', 'unallocated', 'ambiguous'
];

const adminBatchRoutes = [
    '', 'allocate', 'reconcile'
];

const agencyRoutes = [
    'overview', 'agents', 'managers', 'unallocated'
];

function createAdminRoute(name) {
    const dir = path.join(__dirname, 'app/api/admin/attribution', name);
    fs.mkdirSync(dir, { recursive: true });
    
    let methodCall = `AttributionTruthService.get${name.charAt(0).toUpperCase() + name.slice(1)}(user, Object.fromEntries(searchParams), 'GLOBAL')`;
    if (name === 'overview') methodCall = `AttributionTruthService.getAttributionOverview(user, Object.fromEntries(searchParams), 'GLOBAL')`;
    if (name === 'agents') methodCall = `AttributionTruthService.getAgentAttribution(user, Object.fromEntries(searchParams), 'GLOBAL')`;
    if (name === 'managers') methodCall = `AttributionTruthService.getManagerAttribution(user, Object.fromEntries(searchParams), 'GLOBAL')`;
    if (name === 'agencies') methodCall = `AttributionTruthService.getAgencyAttribution(user, Object.fromEntries(searchParams), 'GLOBAL')`;
    if (name === 'carriers') methodCall = `AttributionTruthService.getCarrierAttribution(user, Object.fromEntries(searchParams), 'GLOBAL')`;
    if (name === 'batches') methodCall = `AttributionTruthService.listSpendBatches(user)`;
    if (name === 'unallocated') methodCall = `AttributionTruthService.getUnallocatedSpendQueue(user)`;
    if (name === 'ambiguous') methodCall = `[]`; // Placeholder for ambiguous queue
    
    const content = `import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { AttributionTruthService } from '@/lib/services/attribution-truth.service';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser(request);
        const userRoleStr = (user.role || '').toUpperCase();
        if (!['ADMIN', 'OPS'].includes(userRoleStr)) {
            return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
        }
        const { searchParams } = new URL(request.url);
        const data = await ${methodCall};
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    }
}
`;
    fs.writeFileSync(path.join(dir, 'route.ts'), content);
}

function createAdminBatchRoute(name) {
    const dir = name === '' 
        ? path.join(__dirname, 'app/api/admin/attribution/batches/[id]')
        : path.join(__dirname, 'app/api/admin/attribution/batches/[id]', name);
    fs.mkdirSync(dir, { recursive: true });
    
    let methodCall = `AttributionTruthService.getSpendBatchDetail(user, params.id)`;
    let method = 'GET';
    if (name === 'allocate') {
        methodCall = `AttributionTruthService.getSpendBatchDetail(user, params.id)`; // Placeholder for allocate
        method = 'POST';
    }
    if (name === 'reconcile') {
        methodCall = `AttributionTruthService.reconcileSpendBatch(user, params.id)`;
        method = 'POST';
    }

    const content = `import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { AttributionTruthService } from '@/lib/services/attribution-truth.service';

export async function ${method}(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser(request);
        const userRoleStr = (user.role || '').toUpperCase();
        if (!['ADMIN', 'OPS'].includes(userRoleStr)) {
            return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
        }
        const data = await ${methodCall};
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    }
}
`;
    fs.writeFileSync(path.join(dir, 'route.ts'), content);
}

function createAgencyRoute(name) {
    const dir = path.join(__dirname, 'app/api/agency/attribution', name);
    fs.mkdirSync(dir, { recursive: true });
    
    let methodCall = `AttributionTruthService.get${name.charAt(0).toUpperCase() + name.slice(1)}(user, Object.fromEntries(searchParams), scope)`;
    if (name === 'overview') methodCall = `AttributionTruthService.getAttributionOverview(user, Object.fromEntries(searchParams), scope)`;
    if (name === 'agents') methodCall = `AttributionTruthService.getAgentAttribution(user, Object.fromEntries(searchParams), scope)`;
    if (name === 'managers') methodCall = `AttributionTruthService.getManagerAttribution(user, Object.fromEntries(searchParams), scope)`;
    if (name === 'unallocated') methodCall = `AttributionTruthService.getUnallocatedSpendQueue(user)`; // Will be restricted to org later if needed
    
    const content = `import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { AttributionTruthService } from '@/lib/services/attribution-truth.service';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser(request);
        const userRoleStr = (user.role || '').toUpperCase();
        const memRoleStr = ((user as any).membership_role || '').toUpperCase();
        
        if (!['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'].includes(memRoleStr) && !['OWNER', 'MANAGER', 'ADMIN', 'OPS'].includes(userRoleStr)) {
            return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
        }
        
        const scope = memRoleStr === 'ORG_MANAGER' ? 'MANAGER_DOWNLINE' : 'ORG_DOWNLINE';
        
        const { searchParams } = new URL(request.url);
        const data = await ${methodCall};
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    }
}
`;
    fs.writeFileSync(path.join(dir, 'route.ts'), content);
}

adminRoutes.forEach(createAdminRoute);
adminBatchRoutes.forEach(createAdminBatchRoute);
agencyRoutes.forEach(createAgencyRoute);

console.log('Routes generated successfully.');
