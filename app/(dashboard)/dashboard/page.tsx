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
import { AgencyOwnerDashboard } from '@/components/dashboards/agency-owner-dashboard';
import { OrganizationSelector } from '@/components/dashboards/OrganizationSelector';

type PeriodKey = 'today' | 'week' | 'month' | 'all';

const PERIOD_OPTIONS: { key: PeriodKey; label: string }[] = [
    { key: 'today', label: 'Today' },
    { key: 'week', label: 'Week' },
    { key: 'month', label: 'Month' },
    { key: 'all', label: 'All Time' },
];

function getDateRange(period: PeriodKey): { dateFrom?: string; dateTo?: string } {
    const now = new Date();
    const to = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1); // end of today

    switch (period) {
        case 'today': {
            const from = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            return { dateFrom: from.toISOString(), dateTo: to.toISOString() };
        }
        case 'week': {
            const day = now.getDay();
            const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - day);
            return { dateFrom: from.toISOString(), dateTo: to.toISOString() };
        }
        case 'month': {
            const from = new Date(now.getFullYear(), now.getMonth(), 1);
            return { dateFrom: from.toISOString(), dateTo: to.toISOString() };
        }
        case 'all':
        default:
            return {};
    }
}

export default function DashboardPage() {
    const { data: user, isLoading: isUserLoading } = useUser();
    const searchParams = useSearchParams();
    // Global admins/ops are NEVER treated as agency owners, even if they have an ORG_OWNER membership
    const isGlobalAdmin = ['ADMIN', 'OPS'].includes(user?.role || '');
    const isAgencyOwner = !isGlobalAdmin && (user?.membership_role === 'ORG_OWNER' || user?.membership_role === 'ORG_ADMIN');
    // Agency owners MUST NOT use URL-based org selection — their org is server-forced
    const organizationId = isAgencyOwner ? undefined : (searchParams.get('organizationId') || undefined);
    const [period, setPeriod] = React.useState<PeriodKey>('month');

    const dateRange = getDateRange(period);
    const dateParams = [
        dateRange.dateFrom ? `dateFrom=${encodeURIComponent(dateRange.dateFrom)}` : '',
        dateRange.dateTo ? `dateTo=${encodeURIComponent(dateRange.dateTo)}` : '',
        organizationId ? `organizationId=${organizationId}` : '',
    ].filter(Boolean).join('&');

    const { data: response, isLoading, isError, error } = useQuery({
        queryKey: [...queryKeys.dashboards.summary({ userId: user?.id, role: user?.role }), organizationId, period],
        queryFn: () => apiClient<any>(`/api/dashboards${dateParams ? `?${dateParams}` : ''}`),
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

    // Only show first-run empty state if no agencies exist at all (truly empty system)
    if (user.role === 'ADMIN' && kpis?.admin_metrics) {
        const admin = kpis.admin_metrics;
        const totalAgencies = admin.roster?.total_agencies || 0;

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
        }
    }

    if (user.role === 'RECRUITER') {
        return <RecruiterDashboard user={user} counts={{ /* In a real scenario, this fetches from /api/recruiting/stats */ }} />;
    }

    const isAdminOrOps = ['ADMIN', 'OPS'].includes(user.role);
    const showPeriodToggle = isAdminOrOps || isAgencyOwner;
    const orgName = kpis?.admin_metrics?.active_organization_name;

    return (
        <div className="py-6 max-w-6xl" data-testid="dashboard-page">
            <div className="mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 border-b border-slate-800 pb-4">
                <h1 className="text-3xl font-bold tracking-tight text-slate-100 border-b-4 border-emerald-500 inline-block pb-1" data-testid="dashboard-heading">
                    {isAgencyOwner
                        ? (orgName || 'Agency Overview')
                        : isAdminOrOps
                            ? (orgName || 'Business Overview')
                            : 'Production Overview'}
                </h1>
                <div className="flex items-center gap-3">
                    {showPeriodToggle && (
                        <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg p-0.5" data-testid="period-toggle">
                            {PERIOD_OPTIONS.map((opt) => (
                                <button
                                    key={opt.key}
                                    onClick={() => setPeriod(opt.key)}
                                    className={`px-3 py-1.5 text-[13px] font-medium rounded-md transition-all ${
                                        period === opt.key
                                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                            : 'text-slate-400 hover:text-slate-200 border border-transparent'
                                    }`}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    )}
                    {isAdminOrOps && (
                        <OrganizationSelector />
                    )}
                    {isAdminOrOps && orgName && (
                        <span className="inline-flex items-center px-3 py-1 text-[11px] font-semibold tracking-wider uppercase text-blue-400 bg-blue-500/10 border border-blue-500/20 rounded-full">
                            Viewing {orgName}
                        </span>
                    )}
                    {isAdminOrOps && !orgName && (
                        <span className="inline-flex items-center px-3 py-1 text-[11px] font-semibold tracking-wider uppercase text-slate-400 bg-slate-500/10 border border-slate-500/20 rounded-full">
                            Portfolio View
                        </span>
                    )}
                    {isAgencyOwner && orgName && (
                        <span className="inline-flex items-center px-3 py-1 text-[11px] font-semibold tracking-wider uppercase text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-full">
                            Scoped to {orgName}
                        </span>
                    )}
                </div>
            </div>

            {isAgencyOwner && <AgencyOwnerDashboard user={user} data={kpis} />}
            {user.role === 'AGENT' && !isAgencyOwner && <AgentDashboard user={user} data={kpis} />}
            {user.role === 'MANAGER' && !isAgencyOwner && <ManagerDashboard user={user} data={kpis} />}
            {user.role === 'OPS' && !isAgencyOwner && <OpsDashboard user={user} data={kpis} />}
            {user.role === 'ADMIN' && !isAgencyOwner && <AdminDashboard user={user} data={kpis} />}
        </div>
    );
}
