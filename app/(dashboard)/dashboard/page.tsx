'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { ErrorState } from '@/components/ui/error-state';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { useUser, hasCapability } from '@/hooks/use-user';
import { useSearchParams } from 'next/navigation';

import { AgentDashboard } from '@/components/dashboards/agent-dashboard';
import { ManagerDashboard } from '@/components/dashboards/manager-dashboard';
import { OpsDashboard } from '@/components/dashboards/ops-dashboard';
import { AdminDashboard } from '@/components/dashboards/admin-dashboard';
import { RecruiterDashboard } from '@/components/dashboards/recruiter-dashboard';
import { OrganizationSelector } from '@/components/dashboards/OrganizationSelector';

export default function DashboardPage() {
    const { data: user, isLoading: isUserLoading } = useUser();
    const searchParams = useSearchParams();
    const organizationId = searchParams.get('organizationId') || undefined;

    const { data: response, isLoading, isError, error } = useQuery({
        queryKey: [...queryKeys.dashboards.summary({ userId: user?.id, role: user?.role }), organizationId],
        queryFn: () => apiClient<any>(`/api/dashboards?dateRange=mtd${organizationId ? `&organizationId=${organizationId}` : ''}`),
        enabled: !!user && user.role !== 'RECRUITER',
    });

    if (isUserLoading || (isLoading && user?.role !== 'RECRUITER')) {
        return (
            <div className="w-full space-y-8 animate-pulse p-6">
                <div className="mb-8">
                    <div className="h-10 w-64 bg-slate-800 rounded mb-4" />
                    <div className="h-5 w-96 bg-slate-800/60 rounded" />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="h-32 bg-slate-800/60 rounded-xl border border-slate-800" />
                    <div className="h-32 bg-slate-800/60 rounded-xl border border-slate-800" />
                    <div className="h-32 bg-slate-800/60 rounded-xl border border-slate-800" />
                </div>
            </div>
        );
    }

    if (isError && user?.role !== 'RECRUITER') {
        return (
            <div className="w-full h-96 flex items-center justify-center">
                <div className="bg-slate-900 rounded-xl shadow-xl border border-rose-800 p-12 text-center max-w-lg">
                    <p className="text-sm font-semibold text-rose-400">Failed to load dashboard data.</p>
                    <p className="text-xs text-slate-500 mt-2">{error?.message || 'Please try again later.'}</p>
                </div>
            </div>
        );
    }
    
    if (!user) return null;

    const kpis = response?.data as any;

    if (user.role === 'ADMIN' && kpis?.admin_metrics) {
        const admin = kpis.admin_metrics;
        const totalAgencies = admin.roster?.total_agencies || 0;
        const totalPolicies = kpis.kpi_summary?.written_deal_count || 0;
        const totalStatements = admin.roster?.total_statements || 0;

        if (totalAgencies === 0) {
            return (
                <div className="w-full h-96 flex flex-col items-center justify-center fade-in">
                    <div className="bg-slate-900 rounded-xl shadow-xl border border-slate-800 p-12 text-center max-w-lg">
                        <h2 className="text-lg font-semibold text-slate-200 mb-2">Clean System</h2>
                        <p className="text-sm font-medium text-slate-400 mb-6">Waiting for first agency</p>
                        <a href="/admin/agencies" className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-brand-navy rounded-lg hover:bg-slate-700 transition-colors">
                            Provision Agency
                        </a>
                    </div>
                </div>
            );
        } else if (totalPolicies === 0) {
            return (
                <div className="w-full h-[80vh] flex flex-col items-center justify-center fade-in">
                    <div className="bg-slate-900 rounded-xl shadow-xl border border-slate-800 p-12 text-center max-w-lg">
                        <h2 className="text-lg font-semibold text-slate-200 mb-2">Platform Active</h2>
                        <p className="text-sm font-medium text-slate-400">Waiting for first policy...</p>
                        <p className="text-[13px] text-slate-500 mt-2">Agencies are provisioned, but no applications have been submitted.</p>
                    </div>
                </div>
            );
        } else if (totalStatements === 0) {
            return (
                <div className="w-full h-[80vh] flex flex-col items-center justify-center fade-in">
                    <div className="bg-slate-900 rounded-xl shadow-xl border border-slate-800 p-12 text-center max-w-lg">
                        <h2 className="text-lg font-semibold text-slate-200 mb-2">Production Active</h2>
                        <p className="text-sm font-medium text-slate-400">Waiting for first statement...</p>
                        <p className="text-[13px] text-slate-500 mt-2">Policies exist, but no commission statements have been imported.</p>
                    </div>
                </div>
            );
        }
    }

    if (user.role === 'RECRUITER') {
        return <RecruiterDashboard user={user} counts={{ /* In a real scenario, this fetches from /api/recruiting/stats */ }} />;
    }

    return (
        <div className="py-6 max-w-6xl" data-testid="dashboard-page">
            <div className="mb-8 flex justify-between items-end border-b border-slate-800 pb-4">
                <h1 className="text-3xl font-bold tracking-tight text-slate-100 border-b-4 border-brand-navy inline-block pb-1" data-testid="dashboard-heading">
                    Production Overview
                </h1>
                {['ADMIN', 'OPS'].includes(user.role) && (
                    <OrganizationSelector />
                )}
            </div>

            {user.role === 'AGENT' && <AgentDashboard user={user} data={kpis} />}
            {user.role === 'MANAGER' && <ManagerDashboard user={user} data={kpis} />}
            {user.role === 'OPS' && <OpsDashboard user={user} data={kpis} />}
            {user.role === 'ADMIN' && <AdminDashboard user={user} data={kpis} />}
        </div>
    );
}
