'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { ErrorState } from '@/components/ui/error-state';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { useUser, hasCapability } from '@/hooks/use-user';

import { AgentDashboard } from '@/components/dashboards/agent-dashboard';
import { ManagerDashboard } from '@/components/dashboards/manager-dashboard';
import { OpsDashboard } from '@/components/dashboards/ops-dashboard';
import { AdminDashboard } from '@/components/dashboards/admin-dashboard';
import { RecruiterDashboard } from '@/components/dashboards/recruiter-dashboard';

export default function DashboardPage() {
    const { data: user, isLoading: isUserLoading } = useUser();

    const { data: response, isLoading, isError, error } = useQuery({
        queryKey: queryKeys.dashboards.summary({ userId: user?.id, role: user?.role }),
        queryFn: () => apiClient<any>(`/api/dashboards?dateRange=mtd`),
        enabled: !!user && user.role !== 'RECRUITER',
    });

    if (isUserLoading || (isLoading && user?.role !== 'RECRUITER')) {
        return (
            <div className="w-full space-y-8 animate-pulse p-6">
                <div className="mb-8">
                    <div className="h-10 w-64 bg-slate-200 rounded mb-4" />
                    <div className="h-5 w-96 bg-slate-100 rounded" />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="h-32 bg-slate-100 rounded-xl border border-slate-200" />
                    <div className="h-32 bg-slate-100 rounded-xl border border-slate-200" />
                    <div className="h-32 bg-slate-100 rounded-xl border border-slate-200" />
                </div>
            </div>
        );
    }

    if (isError && user?.role !== 'RECRUITER') return <ErrorState message={error?.message} />;
    
    if (!user) return null;

    const kpis = response?.data as any;

    if (user.role === 'RECRUITER') {
        return <RecruiterDashboard user={user} counts={{ /* In a real scenario, this fetches from /api/recruiting/stats */ }} />;
    }

    return (
        <div className="py-6 max-w-6xl" data-testid="dashboard-page">
            <div className="mb-8">
                <h1 className="text-3xl font-bold tracking-tight text-slate-900 border-b-4 border-brand-navy inline-block pb-1" data-testid="dashboard-heading">
                    Welcome back, {user.first_name}
                </h1>
                <p className="mt-2 text-slate-600">
                    {user.role === 'AGENT' ? 'Here is your production performance and action items.' : 
                     user.role === 'MANAGER' ? 'Review your team production metrics and blockages.' : 
                     'Global system operations and architecture state.'}
                </p>
            </div>

            {user.role === 'AGENT' && <AgentDashboard user={user} data={kpis} />}
            {user.role === 'MANAGER' && <ManagerDashboard user={user} data={kpis} />}
            {user.role === 'OPS' && <OpsDashboard user={user} data={kpis} />}
            {user.role === 'ADMIN' && <AdminDashboard user={user} data={kpis} />}
        </div>
    );
}
