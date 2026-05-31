import React from 'react';
import { requireUser } from '@/lib/auth/require-user';
import { redirect } from 'next/navigation';
import { PersistencySummaryCards } from '@/components/persistency/PersistencySummaryCards';
import { PersistencyFilters } from '@/components/persistency/PersistencyFilters';
import { EarlyLapseQueueTable } from '@/components/persistency/EarlyLapseQueueTable';

export default async function AgentPersistencyPage() {
    const user = await requireUser();
    const userRoleStr = (user.role || '').toUpperCase();
    const memRoleStr = ((user as any).membership_role || '').toUpperCase();
    if (memRoleStr !== 'ORG_AGENT' && userRoleStr !== 'AGENT' && !['ADMIN', 'OPS'].includes(userRoleStr)) {
        redirect('/');
    }

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-slate-100">My Persistency</h1>
                <p className="text-sm text-slate-400 mt-1">Self-only retention metrics</p>
            </div>
            
            <PersistencyFilters />
            <PersistencySummaryCards scope="agent" />
            <EarlyLapseQueueTable scope="agent" />
        </div>
    );
}