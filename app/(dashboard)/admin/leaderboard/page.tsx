'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { useUser } from '@/hooks/use-user';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { Target, Banknote, ShieldAlert } from 'lucide-react';
import { LeaderboardResponseDto } from '@/lib/validators/leaderboards';
import { LoadingPulse } from '@/components/ui/loading-pulse';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { exportToCsv } from '@/lib/utils/export';
import { Download } from 'lucide-react';

export default function InstitutionalLeaderboardPage() {
    const { data: user, isLoading: isUserLoading } = useUser();
    const [mode, setMode] = useState<'commission' | 'override'>('commission');
    const [period, setPeriod] = useState<'month' | 'week' | 'year' | 'today'>('month');

    const { data: response, isLoading, isError, error } = useQuery({
        queryKey: ['institutional-leaderboard', mode, period],
        queryFn: () => apiClient<any>(`/api/leaderboards?mode=${mode}&period=${period}`),
        enabled: !!user && (user.role === 'ADMIN' || user.role === 'OPS')
    });

    if (isUserLoading || isLoading) {
        return <LoadingPulse rows={4} label="Calculating Leaderboard Rankings..." />;
    }

    if (!user || (user.role !== 'ADMIN' && user.role !== 'OPS')) {
        return (
            <div className="p-12 text-center">
                <ShieldAlert className="w-12 h-12 text-rose-500 mx-auto mb-4" />
                <h2 className="text-xl font-bold text-slate-200">Access Denied</h2>
                <p className="text-slate-400 mt-2">Institutional ranking views are restricted to operations payload.</p>
            </div>
        );
    }

    if (isError) {
        return (
            <div className="w-full py-16">
                <ErrorState title="Leaderboard Unavailable" message={(error as any)?.message || 'Failed to load leaderboard ranking metrics.'} />
            </div>
        );
    }

    const rankings: any[] = response?.data?.rankings || [];

    const handleExport = () => {
        if (!rankings.length) return;
        const cols = rankings.map(r => ({
            Rank: r.rank,
            Agent: r.agent_name,
            Deals: r.deal_count,
            [mode === 'commission' ? 'Total Commission' : 'Net Override']: mode === 'commission' ? r.total_commission : r.total_override
        }));
        exportToCsv(`Leaderboard_${mode}_${period}.csv`, cols);
    };

    return (
        <div className="py-6 max-w-5xl mx-auto space-y-6 fade-in" data-testid="institutional-leaderboard-page">
            <div className="mb-8">
                <h1 className="text-3xl font-bold tracking-tight text-slate-100 border-b-4 border-brand-navy inline-block pb-1">
                    Institutional Leaderboard
                </h1>
                <p className="text-sm text-slate-400 mt-2 font-medium">Verified financial hierarchy mapping to business execution dates.</p>
            </div>

            <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 overflow-hidden">
                <div className="px-6 py-5 border-b border-slate-800 bg-slate-950/60 flex flex-col sm:flex-row justify-between items-center gap-4">
                    <div className="flex gap-2 bg-slate-800/50 p-1 rounded-lg">
                        <button 
                            onClick={() => setMode('commission')}
                            className={`px-4 py-2 text-sm font-bold rounded-md transition-colors ${mode === 'commission' ? 'bg-slate-700 text-brand-navy shadow-xl' : 'text-slate-400 hover:text-slate-300'}`}
                        >
                            <Banknote className="w-4 h-4 inline-block mr-2" />
                            Commission Earned
                        </button>
                        <button 
                            onClick={() => setMode('override')}
                            className={`px-4 py-2 text-sm font-bold rounded-md transition-colors ${mode === 'override' ? 'bg-slate-700 text-brand-navy shadow-xl' : 'text-slate-400 hover:text-slate-300'}`}
                        >
                            <Target className="w-4 h-4 inline-block mr-2" />
                            Net Override Contribution
                        </button>
                    </div>

                    <select 
                        value={period}
                        onChange={(e) => setPeriod(e.target.value as any)}
                        className="text-xs font-bold text-brand-navy uppercase tracking-widest bg-slate-800 border border-slate-700 rounded-md py-2 px-4 focus:outline-none focus:ring-2 focus:ring-brand-blue shadow-xl cursor-pointer"
                    >
                        <option value="today">Today</option>
                        <option value="week">This Week</option>
                        <option value="month">Month-to-Date</option>
                        <option value="year">Year-to-Date</option>
                    </select>

                    <button
                        onClick={handleExport}
                        disabled={!rankings.length}
                        className="flex items-center gap-2 px-4 py-2 text-[13px] font-semibold text-slate-400 bg-slate-800 border border-slate-700 hover:border-brand-navy hover:text-brand-navy transition-colors rounded-md disabled:opacity-50"
                    >
                        <Download className="w-3.5 h-3.5" />
                        Export
                    </button>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left align-middle text-slate-400">
                        <thead className="text-[10px] text-slate-400 uppercase bg-slate-950/60 border-b border-slate-800">
                            <tr>
                                <th className="px-6 py-3 w-20">Rank</th>
                                <th className="px-6 py-3">Agent</th>
                                <th className="px-6 py-3 text-right">Deals</th>
                                <th className="px-6 py-3 text-right">
                                    {mode === 'commission' ? 'Total Commission' : 'Net Override'}
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                            {rankings.map((r: any) => {
                                const renderMetric = mode === 'commission' ? r.total_commission : r.total_override;
                                return (
                                    <tr key={r.agent_id} className="hover:bg-slate-800/40 transition-colors group">
                                        <td className="px-6 py-4 font-black text-slate-500 text-lg">
                                            #{r.rank}
                                        </td>
                                        <td className="px-6 py-4 font-bold text-brand-navy text-base">
                                            {r.agent_name}
                                        </td>
                                        <td className="px-6 py-4 font-mono text-sm text-slate-400 text-right">
                                            {r.deal_count}
                                        </td>
                                        <td className="px-6 py-4 font-mono text-base font-black text-emerald-400 text-right">
                                            ${(renderMetric || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                                        </td>
                                    </tr>
                                )
                            })}
                            {rankings.length === 0 && (
                                <tr>
                                    <td colSpan={4} className="px-6 py-8">
                                        <EmptyState title="No Financial Execution" description="No ranked financial data points exist across this period bound." />
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
