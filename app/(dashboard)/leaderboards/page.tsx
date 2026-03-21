'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { EntityHeader } from '@/components/ui/entity-header';
import { DataTable, ColumnDef } from '@/components/ui/data-table';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { ErrorState } from '@/components/ui/error-state';
import { Trophy, Medal } from 'lucide-react';

export default function LeaderboardsPage() {
    const [dateRange, setDateRange] = React.useState('mtd');

    const { data: boardModel, isLoading, isError, error } = useQuery({
        queryKey: queryKeys.leaderboard.global(dateRange, 'premium'),
        queryFn: () => apiClient<any>(`/api/leaderboard?dateRange=${dateRange}&metric=premium`),
    });

    const columns: ColumnDef<any>[] = [
        { 
            header: 'Rank', 
            cell: (r) => (
                <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-slate-400 w-4 text-center">{r.rank}</span>
                    {r.rank === 1 && <Trophy className="h-5 w-5 text-amber-500 fill-amber-500/20" />}
                    {r.rank === 2 && <Medal className="h-5 w-5 text-slate-400 fill-slate-400/20" />}
                    {r.rank === 3 && <Medal className="h-5 w-5 text-amber-700 fill-amber-700/20" />}
                </div>
            )
        },
        { 
            header: 'Agent Name', 
            cell: (r) => (
                <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-full bg-gradient-to-tr from-blue-700 to-indigo-500 text-white flex items-center justify-center font-bold text-xs shadow-sm">
                        {r.agent_name.split(' ').map((n: string) => n[0]).join('')}
                    </div>
                    <span className="font-semibold text-slate-900">{r.agent_name}</span>
                </div>
            )
        },
        { 
            header: 'Policies Placed', 
            cell: (r) => <span className="font-mono">{r.policies_placed_count}</span> 
        },
        { 
            header: 'Total Placed Premium', 
            cell: (r) => <span className="text-slate-900 font-bold tracking-tight">${Number(r.total_placed_premium || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span> 
        },
    ];

    if (isError) return <ErrorState message={error.message} />;

    const ranks = boardModel?.data?.rankings || [];

    return (
        <div className="w-full">
            <EntityHeader 
                title={
                    <div className="flex items-center gap-3">
                        <Trophy className="h-6 w-6 text-amber-500" />
                        <span>Agency Leaderboard</span>
                    </div>
                }
                subtitle="Competitive stack ranking tracking Placed Premium limits globally."
                actions={
                    <select 
                        value={dateRange}
                        onChange={(e) => setDateRange(e.target.value)}
                        className="p-2 border border-slate-200 rounded-md text-sm bg-white font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                        <option value="mtd">Month to Date (MTD)</option>
                        <option value="last_month">Last Month</option>
                        <option value="ytd">Year to Date (YTD)</option>
                        <option value="all">All Time</option>
                    </select>
                }
            />

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden mt-6">
                <DataTable 
                    data={ranks}
                    columns={columns}
                    isLoading={isLoading}
                    emptyTitle="No production metrics logged for this period."
                />
            </div>
            
            <div className="mt-8">
                <p className="text-xs text-slate-400 text-center uppercase tracking-widest">Only active IN FORCE policies generate competitive scoreboard volume inherently logically cleanly intelligently dynamically accurately.</p>
            </div>
        </div>
    );
}
