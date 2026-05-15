const fs = require('fs');
const path = require('path');

const API_BASE = path.join(process.cwd(), 'app/api');
const PAGE_BASE = path.join(process.cwd(), 'app/(dashboard)');

// 1. Setup Guards
const guards = {
    admin: `const user = await requireUser();
        const userRoleStr = (user.role || '').toUpperCase();
        if (!['ADMIN', 'OPS'].includes(userRoleStr)) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }`,
    agency: `const user = await requireUser();
        const userRoleStr = (user.role || '').toUpperCase();
        const memRoleStr = ((user as any).membership_role || '').toUpperCase();
        if (!['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'].includes(memRoleStr) && !['OWNER', 'MANAGER', 'ADMIN', 'OPS'].includes(userRoleStr)) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }`,
    agent: `const user = await requireUser();
        const userRoleStr = (user.role || '').toUpperCase();
        const memRoleStr = ((user as any).membership_role || '').toUpperCase();
        if (memRoleStr !== 'ORG_AGENT' && userRoleStr !== 'AGENT' && !['ADMIN', 'OPS'].includes(userRoleStr)) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }`
};

// Function to inject guards
function injectGuard(filePath, scope) {
    if (fs.existsSync(filePath)) {
        let content = fs.readFileSync(filePath, 'utf8');
        // Only inject if not already injected
        if (!content.includes('userRoleStr =')) {
            content = content.replace(/const user = await requireUser\(\);/g, guards[scope]);
            fs.writeFileSync(filePath, content);
            console.log(`Injected guard into ${filePath}`);
        }
    }
}

// Ensure directory
function ensureDir(dir) {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

// Generate missing GET route
function generateRoute(scope, endpoint, serviceMethod) {
    const routeDir = path.join(API_BASE, scope, 'persistency', endpoint);
    ensureDir(routeDir);
    const content = `import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { PersistencyService } from '@/lib/services/persistency.service';

export async function GET(request: Request) {
    try {
        ${guards[scope]}
        const { searchParams } = new URL(request.url);
        const data = await PersistencyService.${serviceMethod}(user, Object.fromEntries(searchParams));
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: e.status || 500 });
    }
}`;
    fs.writeFileSync(path.join(routeDir, 'route.ts'), content);
    console.log(`Generated route: ${scope}/persistency/${endpoint}`);
}

// Generate missing Policy Page
function generatePolicyPage(scope) {
    const pageDir = path.join(PAGE_BASE, scope, 'persistency/policies/[id]');
    ensureDir(pageDir);
    const content = `import React from 'react';
import { requireUser } from '@/lib/auth/require-user';
import { redirect } from 'next/navigation';
import { PersistencyService } from '@/lib/services/persistency.service';
import { PolicyPersistencyTimeline } from '@/components/persistency/PolicyPersistencyTimeline';
import Link from 'next/link';

export default async function PolicyPersistencyPage({ params }: { params: { id: string } }) {
    const user = await requireUser();
    
    // Page level guard
    const userRoleStr = (user.role || '').toUpperCase();
    const memRoleStr = ((user as any).membership_role || '').toUpperCase();
    ${scope === 'admin' ? `if (!['ADMIN', 'OPS'].includes(userRoleStr)) redirect('/');` : ''}
    ${scope === 'agency' ? `if (!['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'].includes(memRoleStr) && !['OWNER', 'MANAGER', 'ADMIN', 'OPS'].includes(userRoleStr)) redirect('/');` : ''}
    ${scope === 'agent' ? `if (memRoleStr !== 'ORG_AGENT' && userRoleStr !== 'AGENT' && !['ADMIN', 'OPS'].includes(userRoleStr)) redirect('/');` : ''}

    let data;
    try {
        data = await PersistencyService.getPolicyPersistencyDetail(user, params.id);
    } catch (e) {
        redirect(\`/\${scope}/persistency\`);
    }

    return (
        <div className="p-6 max-w-5xl mx-auto space-y-6">
            <div className="flex items-center gap-4">
                <Link href={\`/\${scope}/persistency\`} className="text-sm text-slate-500 hover:text-slate-900 transition-colors">
                    ← Back to Persistency
                </Link>
            </div>
            <div>
                <h1 className="text-2xl font-bold text-slate-900">{data.policy.policy_number}</h1>
                <p className="text-sm text-slate-500 mt-1">
                    {data.policy.first_name} {data.policy.last_name} • {data.policy.carrier_name}
                </p>
            </div>
            
            <PolicyPersistencyTimeline 
                policy={data.policy}
                history={data.history}
            />
        </div>
    );
}`;
    fs.writeFileSync(path.join(pageDir, 'page.tsx'), content);
    console.log(`Generated page: ${scope}/persistency/policies/[id]`);
}

// 2. Add Missing Routes
generateRoute('agency', 'early-lapse', 'getEarlyLapseQueue');
generateRoute('agency', 'risk', 'getRetentionRiskQueue');
generateRoute('agent', 'early-lapse', 'getEarlyLapseQueue');
generateRoute('agent', 'risk', 'getRetentionRiskQueue');

// 3. Add Missing Pages
generatePolicyPage('agency');
generatePolicyPage('agent');
generatePolicyPage('admin'); // Rewrite admin one to ensure it matches the pattern

// 4. Inject Guards into existing API Routes
const adminRoutes = ['summary', 'cohorts', 'agents', 'agencies', 'carriers', 'early-lapse', 'risk', 'policies/[id]'];
const agencyRoutes = ['summary', 'cohorts', 'agents', 'policies/[id]'];
const agentRoutes = ['summary', 'policies/[id]'];

adminRoutes.forEach(r => injectGuard(path.join(API_BASE, 'admin/persistency', r, 'route.ts'), 'admin'));
agencyRoutes.forEach(r => injectGuard(path.join(API_BASE, 'agency/persistency', r, 'route.ts'), 'agency'));
agentRoutes.forEach(r => injectGuard(path.join(API_BASE, 'agent/persistency', r, 'route.ts'), 'agent'));

console.log('✅ Fixes applied.');
