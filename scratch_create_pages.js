const fs = require('fs');
const path = require('path');

const pages = {
    'app/(dashboard)/admin/persistency/page.tsx': `import React from 'react';
import { requireUser } from '@/lib/auth/require-user';
import { redirect } from 'next/navigation';
import { PersistencySummaryCards } from '@/components/persistency/PersistencySummaryCards';
import { PersistencyCohortTable } from '@/components/persistency/PersistencyCohortTable';
import { PersistencyByAgentTable } from '@/components/persistency/PersistencyByAgentTable';
import { PersistencyByAgencyTable } from '@/components/persistency/PersistencyByAgencyTable';
import { PersistencyByCarrierTable } from '@/components/persistency/PersistencyByCarrierTable';
import { EarlyLapseQueueTable } from '@/components/persistency/EarlyLapseQueueTable';
import { RetentionRiskQueueTable } from '@/components/persistency/RetentionRiskQueueTable';
import { PersistencyFilters } from '@/components/persistency/PersistencyFilters';

export default async function AdminPersistencyPage() {
    const user = await requireUser();
    if (user.role !== 'ADMIN' && user.role !== 'OPS') redirect('/');

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-slate-900">Global Persistency & Retention</h1>
                <p className="text-sm text-slate-500 mt-1">Lifecycle truth and retention operations</p>
            </div>
            
            <PersistencyFilters />
            <PersistencySummaryCards scope="admin" />
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <EarlyLapseQueueTable scope="admin" />
                <RetentionRiskQueueTable scope="admin" />
            </div>

            <PersistencyCohortTable scope="admin" />
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <PersistencyByAgencyTable />
                <PersistencyByCarrierTable />
            </div>
            
            <PersistencyByAgentTable scope="admin" />
        </div>
    );
}`,
    'app/(dashboard)/agency/persistency/page.tsx': `import React from 'react';
import { requireUser } from '@/lib/auth/require-user';
import { redirect } from 'next/navigation';
import { PersistencySummaryCards } from '@/components/persistency/PersistencySummaryCards';
import { PersistencyCohortTable } from '@/components/persistency/PersistencyCohortTable';
import { PersistencyByAgentTable } from '@/components/persistency/PersistencyByAgentTable';
import { EarlyLapseQueueTable } from '@/components/persistency/EarlyLapseQueueTable';
import { PersistencyFilters } from '@/components/persistency/PersistencyFilters';

export default async function AgencyPersistencyPage() {
    const user = await requireUser();
    const role = (user.role || '').toUpperCase();
    const memRole = ((user as any).membership_role || '').toUpperCase();
    const valid = ['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER', 'MANAGER'].includes(role) || ['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER', 'MANAGER'].includes(memRole);
    if (!valid) redirect('/');

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-slate-900">Agency Persistency</h1>
                <p className="text-sm text-slate-500 mt-1">Retention reporting for your downline</p>
            </div>
            
            <PersistencyFilters />
            <PersistencySummaryCards scope="agency" />
            
            <EarlyLapseQueueTable scope="agency" />
            <PersistencyCohortTable scope="agency" />
            <PersistencyByAgentTable scope="agency" />
        </div>
    );
}`,
    'app/(dashboard)/agent/persistency/page.tsx': `import React from 'react';
import { requireUser } from '@/lib/auth/require-user';
import { redirect } from 'next/navigation';
import { PersistencySummaryCards } from '@/components/persistency/PersistencySummaryCards';
import { PersistencyFilters } from '@/components/persistency/PersistencyFilters';
import { EarlyLapseQueueTable } from '@/components/persistency/EarlyLapseQueueTable';

export default async function AgentPersistencyPage() {
    const user = await requireUser();

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-slate-900">My Persistency</h1>
                <p className="text-sm text-slate-500 mt-1">Self-only retention metrics</p>
            </div>
            
            <PersistencyFilters />
            <PersistencySummaryCards scope="agent" />
            <EarlyLapseQueueTable scope="agent" />
        </div>
    );
}`,
    'app/(dashboard)/admin/persistency/policies/[id]/page.tsx': `import React from 'react';
import { requireUser } from '@/lib/auth/require-user';
import { redirect } from 'next/navigation';
import { PolicyPersistencyTimeline } from '@/components/persistency/PolicyPersistencyTimeline';

export default async function AdminPolicyPersistencyPage({ params }: { params: { id: string } }) {
    const user = await requireUser();
    if (user.role !== 'ADMIN' && user.role !== 'OPS') redirect('/');

    return (
        <div className="p-8 max-w-5xl mx-auto">
            <div className="mb-8">
                <h1 className="text-2xl font-bold text-slate-900">Policy Lifecycle & Retention</h1>
                <p className="text-sm text-slate-500 mt-1">Policy ID: {params.id}</p>
            </div>
            <PolicyPersistencyTimeline policyId={params.id} scope="admin" />
        </div>
    );
}`
};

for (const [filename, content] of Object.entries(pages)) {
    const fullPath = path.join(process.cwd(), filename);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content);
    console.log('Created', filename);
}
