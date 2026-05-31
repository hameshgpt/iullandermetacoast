import * as React from 'react';
import { usePerformanceMetrics } from '@/hooks/use-performance';
import { PerformanceDashboardPayloadDTO } from '@/lib/validators/performance';
import { useUser } from '@/hooks/use-user';
import { LoadingSpinner } from '../ui/loading-spinner';
import { ErrorState } from '../ui/error-state';
import { EmptyState } from '../ui/empty-state';
import { Badge } from '../ui/badge';
import { TrendingUp, TrendingDown, Target, Users } from 'lucide-react';

export interface LeaderboardRanking {
    agent_id: string;
    first_name: string;
    last_name: string;
    rank: number;
    deals_count: number;
    total_premium: number;
}

// Local aliases for clearer mapping
export type LeadSourceMetric = PerformanceDashboardPayloadDTO['lead_sources'][number];
export type RecruiterPerformance = PerformanceDashboardPayloadDTO['recruiter_performances'][number];

export interface LeaderboardContext {
    rank: number;
    gap_to_next: number;
}

const tableHeaderClass = "px-6 py-3.5 text-left text-[12px] font-medium text-slate-400 tracking-wide";
const tableWrapperClass = "bg-slate-900 rounded-2xl border border-slate-800 shadow-xl overflow-hidden mt-6";

export function AgentPerformanceTable({ compact = false }: { compact?: boolean } = {}) {
    const { data: user } = useUser();
    const [period, setPeriod] = React.useState('ALL_TIME');
    const [data, setData] = React.useState<{ rankings: LeaderboardRanking[], currentUserContext: LeaderboardContext | null } | null>(null);
    const [prevRanks, setPrevRanks] = React.useState<Record<string, number>>({});
    const [rankDiffs, setRankDiffs] = React.useState<Record<string, number | 'NEW'>>({});
    const [isLoading, setIsLoading] = React.useState(true);
    const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
    const fetchingRef = React.useRef(false);
    const timeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
    const isMounted = React.useRef(true);

    const fetchLiveRankings = async () => {
        if (fetchingRef.current) return;
        fetchingRef.current = true;
        try {
            const res = await fetch(`/api/dashboards/leaderboard?period=${period}`);
            if (res.ok) {
                const json = await res.json();

                if (json.rankings) {
                    setPrevRanks(prev => {
                        const currentRanks: Record<string, number> = {};
                        const newDiffs: Record<string, number | 'NEW'> = {};
                        let hasChanges = false;

                        json.rankings.forEach((p: LeaderboardRanking) => {
                            currentRanks[p.agent_id] = p.rank;
                            if (prev[p.agent_id] !== undefined) {
                                const diff = prev[p.agent_id] - p.rank; 
                                if (diff !== 0) {
                                    newDiffs[p.agent_id] = diff;
                                    hasChanges = true;
                                }
                            } else if (Object.keys(prev).length > 0) {
                                newDiffs[p.agent_id] = 'NEW';
                                hasChanges = true;
                            }
                        });

                        if (hasChanges) {
                            setRankDiffs(rd => ({ ...rd, ...newDiffs }));
                            if (timeoutRef.current) clearTimeout(timeoutRef.current);
                            timeoutRef.current = setTimeout(() => {
                                if (isMounted.current) {
                                    setRankDiffs(rd => {
                                        const next = { ...rd };
                                        Object.keys(newDiffs).forEach(id => delete next[id]);
                                        return next;
                                    });
                                }
                            }, 1500); 
                        }
                        return currentRanks;
                    });
                }
                
                if (isMounted.current) {
                    setData(json);
                    setErrorMsg(null);
                }
            } else {
                if (isMounted.current) setErrorMsg("Failed to load rankings: server returned non-200");
            }
        } catch (e: any) {
            if (isMounted.current) {
                setErrorMsg(e.message || 'Failed to fetch rankings');
            }
        } finally {
            if (isMounted.current) {
                setIsLoading(false);
            }
            fetchingRef.current = false;
        }
    };

    React.useEffect(() => {
        isMounted.current = true;
        fetchLiveRankings();
        const tick = () => {
            if (typeof document !== 'undefined' && !document.hidden && isMounted.current) {
                fetchLiveRankings();
            }
        };
        const interval = setInterval(tick, 5000);
        return () => {
            isMounted.current = false;
            clearInterval(interval);
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
        };
    }, [period]);

    const ctx = data?.currentUserContext;
    const rankings = data?.rankings || [];

    return (
        <div className={compact ? "w-full overflow-hidden" : tableWrapperClass}>
            {!compact && (
                <div className="px-8 py-5 border-b border-slate-800 bg-slate-950/60 flex justify-between items-center rounded-t-2xl">
                    <div className="flex items-center gap-4">
                        <h3 className="text-[15px] font-semibold text-slate-100 tracking-tight">Production Ladder</h3>
                        {ctx && ctx.rank && (
                            <span className="text-[12px] font-medium text-slate-400 bg-slate-800 border border-slate-700 px-3 py-1 rounded-full flex items-center">
                                Your Active Rank <span className="ml-2 font-bold text-slate-200">#{ctx.rank}</span>
                            </span>
                        )}
                    </div>
                    <select
                        value={period}
                        onChange={(e) => setPeriod(e.target.value)}
                        className="text-[13px] font-medium text-slate-200 bg-slate-800 border border-slate-700 rounded-md py-1.5 pl-3 pr-8 focus:ring-1 focus:ring-brand-navy cursor-pointer transition-shadow"
                    >
                        <option value="DAY">Daily</option>
                        <option value="WEEK">Weekly</option>
                        <option value="MONTH">Monthly</option>
                        <option value="ALL_TIME">All Time</option>
                    </select>
                </div>
            )}

            {errorMsg && (
                <div className="p-6 pb-0">
                    <ErrorState 
                        title="Live Sync Paused"
                        message={errorMsg}
                        retry={() => { setErrorMsg(null); fetchLiveRankings(); }}
                    />
                </div>
            )}

            {compact && (
                <div className={`bg-transparent px-6 py-3 flex items-center justify-between`}>
                    {ctx && ctx.rank ? (
                        <div className="flex flex-wrap items-center gap-4">
                            <span className="text-[12px] font-medium text-slate-400 tracking-wide flex items-center">
                                Your Active Rank <span className="ml-2 px-2 py-0.5 bg-slate-800 text-slate-300 rounded-md">#{ctx.rank}</span>
                            </span>
                            {ctx.gap_to_next > 0 && (
                                <span className="text-[12px] font-medium text-slate-500 tracking-wide">
                                    <span className="text-amber-300 mr-1">+${(ctx.gap_to_next || 0).toLocaleString()}</span> to pass #{ctx.rank - 1}
                                </span>
                            )}
                            {ctx.rank === 1 && (
                                <span className="px-2 py-0.5 text-[11px] font-medium text-emerald-400 bg-emerald-950/30 border border-emerald-800 rounded-md">
                                    Institutional Leader
                                </span>
                            )}
                        </div>
                    ) : (
                        <div className="text-[12px] font-medium text-slate-500 tracking-wide">
                            Waiting for rank data.
                        </div>
                    )}
                </div>
            )}

            {isLoading && rankings.length === 0 ? (
                <div className="p-8 flex justify-center"><LoadingSpinner /></div>
            ) : rankings.length === 0 ? (
                <div className="py-12 px-6 flex flex-col items-center justify-center text-center">
                     <TrendingUp className="w-8 h-8 opacity-10 mb-3" />
                     <p className="text-[14px] font-medium text-slate-300">
                         {period === 'ALL_TIME' ? 'Waiting for performance data' : `No production recorded for this ${period === 'DAY' ? 'day' : period === 'WEEK' ? 'week' : 'month'}.`}
                     </p>
                     <p className="text-[13px] text-slate-500 max-w-sm mt-1 mb-0">
                         {period === 'ALL_TIME' ? 'Ranking updates will appear here as production is recorded.' : 'Try switching to All Time or Monthly for full production rankings.'}
                     </p>
                </div>
            ) : (
                <div className="overflow-x-auto">
                    <table className="min-w-full text-left align-middle text-slate-200 border-collapse">
                        <thead className="bg-slate-950/60 border-y border-slate-800">
                            <tr>
                                <th className={tableHeaderClass} title="Ties are broken by lower cost per acquisition within the current ranking window.">
                                    Rank <span className="ml-1 cursor-help text-slate-600 opacity-60">ⓘ</span>
                                </th>
                                <th className={tableHeaderClass}>Agent Name</th>
                                <th className={tableHeaderClass + " text-right"}>Deals</th>
                                <th className={tableHeaderClass + " text-right"}>Estimated Production</th>
                            </tr>
                        </thead>
                        <tbody className="bg-transparent divide-y divide-slate-800">
                            {rankings.map((p: LeaderboardRanking) => {
                                const isMe = user?.id === p.agent_id;
                                const diff = rankDiffs[p.agent_id] || 0;
                                const isNew = diff === 'NEW';
                                const isUp = !isNew && (diff as number) > 0;
                                const isDown = !isNew && (diff as number) < 0;
                                const isTop3 = p.rank <= 3;

                                let highlightClass = isMe ? "bg-slate-800/50" : "";
                                if (isNew) highlightClass = "bg-slate-800/30 border-l-2 border-slate-600";
                                if (isUp) highlightClass = "bg-emerald-950/20 border-l-2 border-emerald-500";
                                if (isDown) highlightClass = "bg-rose-950/20 border-l-2 border-rose-500";

                                return (
                                    <tr key={p.agent_id} className={`${highlightClass} hover:bg-slate-800/40/40 transition-colors border-b border-slate-800 last:border-0`}>
                                        <td className="px-6 py-4 text-[14px] font-medium text-slate-200 relative">
                                            {isMe && <div className="absolute left-0 top-0 bottom-0 w-[3px] bg-slate-8000"></div>}
                                            <span className="flex items-center">
                                                <span className={isTop3 ? "text-slate-100 font-bold" : "text-slate-400"}>#{p.rank}</span>
                                                {isNew && <span className="ml-3 hidden sm:inline-flex text-[10px] text-slate-400 font-medium px-1.5 py-0.5 bg-slate-800 rounded-sm">Active</span>}
                                                {isUp && <span className="ml-3 hidden sm:inline-flex text-[10px] text-emerald-400 font-medium px-1.5 py-0.5 bg-emerald-950/30 rounded-sm"><TrendingUp className="w-3 h-3 mr-0.5" /> {diff}</span>}
                                                {isDown && <span className="ml-3 hidden sm:inline-flex text-[10px] text-rose-400 font-medium px-1.5 py-0.5 bg-rose-950/30 rounded-sm"><TrendingDown className="w-3 h-3 mr-0.5" /> {Math.abs(diff as number)}</span>}
                                            </span>
                                        </td>
                                        <td className={`px-6 py-4 text-[14px] min-w-[120px] ${isTop3 ? 'font-semibold text-slate-100' : 'font-medium text-slate-200'}`}>
                                            {p.first_name} {p.last_name}
                                            {isMe && <span className="ml-2 text-[10px] text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded-sm">You</span>}
                                        </td>
                                        <td className="px-6 py-4 text-[14px] font-medium text-slate-400 text-right">
                                            {p.deals_count || 0}
                                        </td>
                                        <td className={`px-6 py-4 text-[14px] tracking-tight text-right font-mono ${isTop3 ? 'font-bold text-slate-100' : 'font-medium text-slate-200'}`}>
                                            ${Number(p.total_premium || 0).toLocaleString()}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

export function LeadSourceTable() {
    const { data, isLoading, isError } = usePerformanceMetrics();

    if (isLoading) return <div className="p-12 border border-slate-800 rounded-xl flex justify-center"><LoadingSpinner /></div>;
    if (isError) return (
        <div className="bg-transparent rounded-2xl border border-dashed border-slate-700 mt-6 p-8">
            <ErrorState title="Telemetry Error" message="Metrics will populate as production is recorded." />
        </div>
    );

    const pd = data || {};
    const sources = (pd as any).lead_sources || [];

    return (
        <div className={tableWrapperClass}>
            <div className="px-6 py-5 border-b border-slate-800 bg-slate-950/60">
                <h3 className="text-[14px] font-medium text-slate-200 tracking-tight">Lead Source ROI Attribution</h3>
            </div>
            <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-800">
                    <thead className="bg-slate-950/60">
                        <tr>
                            <th className={tableHeaderClass}>Source Code</th>
                            <th className={tableHeaderClass}>Apps Entered</th>
                            <th className={tableHeaderClass}>Placed Premium</th>
                            <th className={tableHeaderClass}>Paid Commissions</th>
                            <th className={tableHeaderClass}>Placement Rate</th>
                        </tr>
                    </thead>
                    <tbody className="bg-transparent divide-y divide-slate-800">
                        {sources.length === 0 ? (
                            <tr>
                                <td colSpan={5} className="py-12 px-6 flex flex-col items-center justify-center text-center">
                                    <Target className="w-8 h-8 opacity-10 mb-3" />
                                    <p className="text-[14px] font-medium text-slate-300">No attribution data yet</p>
                                    <p className="text-[13px] text-slate-500 max-w-sm mt-1 mb-0">Tracking will appear here once applications are placed.</p>
                                </td>
                            </tr>
                        ) : (
                            sources.map((s: LeadSourceMetric) => (
                                <tr key={s.source} className="hover:bg-slate-800/40/40 transition-colors">
                                    <td className="px-6 py-4 text-[14px] font-medium text-slate-200 min-w-[120px]">{s.source}</td>
                                    <td className="px-6 py-4 text-[14px] text-slate-400">{s.deal_count || 0}</td>
                                    <td className="px-6 py-4 text-[14px] font-medium tracking-tight text-slate-200 font-mono">${Number(s.placed_premium || 0).toLocaleString()}</td>
                                    <td className="px-6 py-4 text-[14px] font-medium tracking-tight text-slate-300 font-mono">${Number(s.paid_commissions || 0).toLocaleString()}</td>
                                    <td className="px-6 py-4 text-[14px] text-slate-400">{s.placement_rate || 0}%</td>
                                </tr>
                            )))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

export function RecruiterPerformanceTable() {
    const { data, isLoading, isError } = usePerformanceMetrics();

    if (isLoading) return <div className="p-12 border border-slate-800 rounded-xl flex justify-center"><LoadingSpinner /></div>;
    if (isError) return (
        <div className="bg-transparent rounded-2xl border border-dashed border-slate-700 mt-6 p-8">
            <ErrorState title="Data Unavailable" message="Metrics will populate as production is recorded." />
        </div>
    );

    const pd = data || {};
    const recruiters = (pd as any).recruiter_performances || [];

    return (
        <div className={tableWrapperClass}>
            <div className="px-6 py-5 border-b border-slate-800 bg-slate-950/60">
                <h3 className="text-[14px] font-medium text-slate-200 tracking-tight">Recruiter Conversion Metrics</h3>
            </div>
            <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-800">
                    <thead className="bg-slate-950/60">
                        <tr>
                            <th className={tableHeaderClass}>Recruiter</th>
                            <th className={tableHeaderClass}>Assigned</th>
                            <th className={tableHeaderClass}>Hired / Contracted</th>
                            <th className={tableHeaderClass}>Contact Rate</th>
                            <th className={tableHeaderClass}>Qualification Rate</th>
                            <th className={tableHeaderClass}>Hire Rate</th>
                            <th className={tableHeaderClass}>Contracted Rate</th>
                        </tr>
                    </thead>
                    <tbody className="bg-transparent divide-y divide-slate-800">
                        {recruiters.length === 0 ? (
                            <tr>
                                <td colSpan={7} className="py-12 px-6 flex flex-col items-center justify-center text-center">
                                    <Users className="w-8 h-8 opacity-10 mb-3" />
                                    <p className="text-[14px] font-medium text-slate-300">No recruitment data yet</p>
                                    <p className="text-[13px] text-slate-500 max-w-sm mt-1 mb-0">Metrics will populate as candidates progress through the pipeline.</p>
                                </td>
                            </tr>
                        ) : (
                            recruiters.map((r: RecruiterPerformance) => (
                                <tr key={r.recruiter_id} className="hover:bg-slate-800/40/40 transition-colors">
                                    <td className="px-6 py-4 text-[14px] font-medium text-slate-200 min-w-[120px]">{r.recruiter_name}</td>
                                    <td className="px-6 py-4 text-[14px] text-slate-400">{r.assigned_count || 0}</td>
                                    <td className="px-6 py-4 text-[14px] font-medium text-slate-200 min-w-[120px]">{r.hired_count || 0} <span className="text-[12px] text-slate-500 font-normal">/ {r.contracted_count || 0}</span></td>
                                    <td className="px-6 py-4 text-[14px] text-slate-400">{r.contact_rate || 0}%</td>
                                    <td className="px-6 py-4 text-[14px] text-slate-400">{r.qualification_rate || 0}%</td>
                                    <td className="px-6 py-4 text-[14px] text-slate-400">{r.hire_rate || 0}%</td>
                                    <td className="px-6 py-4 text-[14px] text-slate-400">{r.contracted_rate || 0}%</td>
                                </tr>
                            )))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

export function PersonalPerformancePace() {
    const { data, isLoading, isError } = usePerformanceMetrics();

    if (isLoading) return <div className="p-12 border border-slate-800 rounded-xl flex justify-center"><LoadingSpinner /></div>;
    if (isError) return null;

    const pd = data || {};
    const me = (pd as any).agent_performances?.[0];

    if (!me) return (
        <div className="bg-transparent rounded-2xl border border-dashed border-slate-700 p-8 text-center text-slate-400">
            No production data available for this period.
        </div>
    );

    return (
        <div className="bg-slate-900 rounded-2xl shadow-xl p-8 text-white relative overflow-hidden">
            <div className="absolute top-0 right-0 p-3 opacity-[0.03]">
                <TrendingUp className="w-48 h-48" />
            </div>
            <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div>
                    <h3 className="text-xl font-normal tracking-tight text-white mb-6">Personal Performance</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-8">
                        <div>
                            <p className="text-[11px] font-medium text-slate-400 uppercase tracking-widest mb-1">Composite Score</p>
                            <p className="text-3xl font-light text-white">{Number(me.composite_score || 0).toLocaleString()}</p>
                        </div>
                        <div>
                            <p className="text-[11px] font-medium text-slate-400 uppercase tracking-widest mb-1">Placed</p>
                            <p className="text-3xl font-normal text-white font-mono">${Number(me.placed_premium || 0).toLocaleString()}</p>
                        </div>
                        <div>
                            <p className="text-[11px] font-medium text-slate-400 uppercase tracking-widest mb-1">Paid</p>
                            <p className="text-3xl font-normal text-white font-mono">${Number(me.paid_commissions || 0).toLocaleString()}</p>
                        </div>
                        <div>
                            <p className="text-[11px] font-medium text-slate-400 uppercase tracking-widest mb-1">Placement / Persistency</p>
                            <p className="text-xl font-normal text-slate-200">{Number(me.placement_rate || 0).toLocaleString()}% <span className="text-slate-600 mx-1">/</span> {Number(me.persistency_rate || 0).toLocaleString()}%</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
