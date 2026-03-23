'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { EntityHeader } from '@/components/ui/entity-header';
import { DataTable, ColumnDef } from '@/components/ui/data-table';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { ErrorState } from '@/components/ui/error-state';
import { Trophy, Medal } from 'lucide-react';
import { useUser } from '@/hooks/use-user';

export default function LeaderboardsPage() {
    const { data: user } = useUser();
    const [dateRange, setDateRange] = React.useState('mtd');

    const { data: boardModel, isLoading, isError, error } = useQuery({
        queryKey: queryKeys.leaderboards.rankings({ dateRange, metric: 'premium' }),
        queryFn: () => apiClient<any>(`/api/leaderboards?dateRange=${dateRange}&metric=premium`),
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
                <Link href={`/applications?agentId=${r.agent_id}`} className="flex items-center gap-3 hover:bg-slate-50 p-1.5 rounded-lg transition-colors group">
                    <div className={`h-8 w-8 rounded-full ${r.agent_id === user?.id ? 'bg-gradient-to-tr from-emerald-600 to-teal-400 ring-2 ring-emerald-300' : 'bg-gradient-to-tr from-blue-700 to-indigo-500'} text-white flex items-center justify-center font-bold text-xs shadow-sm group-hover:shadow-md transition-shadow`}>
                        {r.agent_name.split(' ').map((n: string) => n[0]).join('')}
                    </div>
                    <span className="font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                        {r.agent_name}
                        {r.agent_id === user?.id && <span className="ml-2 text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">YOU</span>}
                    </span>
                </Link>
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
                subtitle="Ranked by Annual Premium Written"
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

            {/* Ranking Banner */}
            {(() => {
                const myRank = ranks.find((r: any) => r.agent_id === user?.id);
                const leader = ranks[0];
                if (!myRank || !leader || ranks.length === 0) return null;
                const gapToFirst = myRank.rank === 1 ? 0 : Number(leader.total_placed_premium || 0) - Number(myRank.total_placed_premium || 0);
                return (
                    <div className="mt-6 mb-4 bg-gradient-to-r from-slate-900 to-slate-800 rounded-xl p-5 flex items-center justify-between text-white shadow-lg border border-slate-700">
                        <div className="flex items-center gap-4">
                            <div className="bg-amber-500/20 p-3 rounded-lg">
                                <Trophy className="h-7 w-7 text-amber-400" />
                            </div>
                            <div>
                                <p className="text-2xl font-black tracking-tight">You are #{myRank.rank} <span className="text-slate-400 text-sm font-medium">this month</span></p>
                                {myRank.rank > 1 && (
                                    <p className="text-sm text-slate-400 mt-0.5">
                                        <span className="text-amber-400 font-bold">${gapToFirst.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span> behind #1
                                    </p>
                                )}
                                {myRank.rank === 1 && (
                                    <p className="text-sm text-emerald-400 font-bold mt-0.5">You&apos;re leading the board 🏆</p>
                                )}
                            </div>
                        </div>
                        <div className="text-right">
                            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Your Premium</p>
                            <p className="text-xl font-black text-emerald-400">${Number(myRank.total_placed_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                        </div>
                    </div>
                );
            })()}

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden mt-2">
                <DataTable 
                    data={ranks}
                    columns={columns}
                    isLoading={isLoading}
                    emptyTitle="No production metrics logged for this period."
                    rowClassName={(r: any) => r.agent_id === user?.id ? 'bg-emerald-50/60 border-l-4 border-l-emerald-500' : ''}
                />
            </div>
            
            <div className="mt-8">
                <p className="text-xs text-slate-400 text-center uppercase tracking-widest">Ranking is based on Placed Premium (in-force annualized).</p>
            </div>
        </div>
    );
}
