'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { EntityHeader } from '@/components/ui/entity-header';
import { StatCard } from '@/components/ui/stat-card';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { ErrorState } from '@/components/ui/error-state';
import { useUser, hasCapability } from '@/hooks/use-user';
import { DollarSign, ShieldCheck, Users, TrendingUp, HandCoins } from 'lucide-react';

function RecruiterDashboardView() {
    const { data: res } = useQuery({
        queryKey: ['recruits', 'dashboard-kpis'],
        queryFn: () => apiClient<any>('/api/recruiting?limit=500'),
    });
    const recruits = res?.data?.data || [];
    const newCount = recruits.filter((r: any) => r.status === 'NEW').length;
    const interviewCount = recruits.filter((r: any) => r.status === 'INTERVIEW_SCHEDULED').length;
    const hiredCount = recruits.filter((r: any) => ['HIRED', 'CONVERTED_TO_AGENT'].includes(r.status)).length;
    
    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <StatCard title="New Uncontacted Applicants" value={newCount.toString()} icon={<Users />} trendVariant="neutral" description="Requires immediate review" />
            <StatCard title="Upcoming Interviews" value={interviewCount.toString()} icon={<Users />} trendVariant="neutral" description="Pending recruiter action" />
            <StatCard title="Hired / Converted" value={hiredCount.toString()} icon={<TrendingUp />} trendVariant="up" description="Total onboarded" />
        </div>
    );
}

export default function DashboardPage() {
    const { data: user } = useUser();
    const isLeadership = hasCapability(user, ['MANAGER', 'ADMIN']);

    const { data: kpiModel, isLoading, isError, error } = useQuery({
        queryKey: queryKeys.dashboard.kpis(user?.id || 'guest', user?.role || 'GUEST', undefined),
        queryFn: () => apiClient<any>('/api/dashboard/kpis?dateRange=mtd'),
        enabled: !!user,
    });

    if (isLoading) return <div className="h-[60vh] flex items-center justify-center"><LoadingSpinner size="lg" /></div>;
    if (isError) return <ErrorState message={error?.message} />;

    const kpis = kpiModel?.data;
    if (!kpis) return <ErrorState message="Failed to load dashboard aggregates" />;

    return (
        <div className="w-full space-y-8">
            <EntityHeader 
                title={
                    <span className="bg-gradient-to-r from-blue-700 to-indigo-600 bg-clip-text text-transparent">
                        Good morning, {user?.first_name}
                    </span>
                }
                subtitle={isLeadership ? "Agency-wide Month-to-Date (MTD) Performance Overview" : "Your personal pipeline Month-to-Date metrics"}
            />

            {user?.role === 'RECRUITER' ? (
                <RecruiterDashboardView />
            ) : (
                <>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                        <StatCard 
                            title="Active Lead Volume" 
                            value={kpis.total_active_leads.toLocaleString()} 
                            icon={<Users />} 
                            trendVariant="neutral"
                            description="Current pipeline strength"
                        />
                        
                        <StatCard 
                            title="Conversion Rate" 
                            value={`${kpis.conversion_rate.toFixed(1)}%`} 
                            icon={<TrendingUp />} 
                            trendVariant={kpis.conversion_rate > 15 ? 'up' : 'neutral'}
                            description="Leads → Clients (30d block)"
                        />

                        <StatCard 
                            title="Total Placed Premium" 
                            value={`$${(kpis.total_placed_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                            icon={<ShieldCheck />} 
                            trendVariant="up"
                            description="In-Force annualized"
                        />

                        {isLeadership && (
                            <StatCard 
                                title="Paid Commissions" 
                                value={`$${(kpis.paid_commission_total || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                                icon={<DollarSign />} 
                                trendVariant="up"
                                description="Carrier settled (MTD)"
                            />
                        )}
                    </div>

                    <div className="pt-8 border-t border-slate-200">
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="text-lg font-semibold text-slate-900">Task Completion Health</h3>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
                                <div className="h-12 w-12 rounded-full bg-slate-100 flex items-center justify-center shrink-0 border border-slate-200">
                                    <HandCoins className="h-6 w-6 text-slate-400" />
                                </div>
                                <div>
                                    <p className="text-sm font-semibold text-slate-900 leading-tight">Pending Tasks</p>
                                    <p className="text-2xl font-bold text-slate-700">{kpis.task_completion_stats.pending}</p>
                                </div>
                            </div>

                            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
                                <div className="h-12 w-12 rounded-full bg-emerald-50 flex items-center justify-center shrink-0 border border-emerald-100">
                                    <HandCoins className="h-6 w-6 text-emerald-500" />
                                </div>
                                <div>
                                    <p className="text-sm font-semibold text-slate-900 leading-tight">Completed Tasks</p>
                                    <p className="text-2xl font-bold text-slate-700">{kpis.task_completion_stats.completed}</p>
                                </div>
                            </div>

                            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
                                <div className="h-12 w-12 rounded-full bg-blue-50 flex items-center justify-center shrink-0 border border-blue-100">
                                    <HandCoins className="h-6 w-6 text-blue-500" />
                                </div>
                                <div>
                                    <p className="text-sm font-semibold text-slate-900 leading-tight">Completion Velocity</p>
                                    <p className="text-2xl font-bold text-slate-700">
                                        {kpis.task_completion_stats.completed + kpis.task_completion_stats.pending === 0 
                                            ? '0%' 
                                            : `${Math.round((kpis.task_completion_stats.completed / (kpis.task_completion_stats.completed + kpis.task_completion_stats.pending)) * 100)}%`}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
