import React from 'react';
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
                <h1 className="text-2xl font-bold text-slate-100">Global Persistency & Retention</h1>
                <p className="text-sm text-slate-400 mt-1">Lifecycle truth and retention operations</p>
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
}