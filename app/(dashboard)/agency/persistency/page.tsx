import React from 'react';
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
}