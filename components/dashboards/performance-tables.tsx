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

export function AgentPerformanceTable() {
    const { data: user } = useUser();
    const [period, setPeriod] = React.useState('WEEK');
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
                                const diff = prev[p.agent_id] - p.rank; // old minus new -> positive is an improvement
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
                            }, 1500); // Subtle 1.5s highlight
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
        // Initial Fetch
        fetchLiveRankings();
        // Polling Engine expecting tab visibility check against memory leaks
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
        <div className="bg-white rounded-md shadow-[0_1px_3px_0_rgba(0,0,0,0.02)] border border-slate-200 overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-200 bg-slate-50 flex justify-between items-center">
                <h3 className="text-lg font-bold text-brand-navy">Live Agent Leaderboard</h3>
                <select
                    value={period}
                    onChange={(e) => setPeriod(e.target.value)}
                    className="ml-4 text-xs font-bold text-brand-navy uppercase tracking-widest bg-white border border-slate-200 rounded-md py-1.5 px-3 focus:outline-none focus:ring-2 focus:ring-brand-blue shadow-sm cursor-pointer"
                >
                    <option value="DAY">Daily</option>
                    <option value="WEEK">Weekly</option>
                    <option value="MONTH">Monthly</option>
                    <option value="ALL_TIME">All Time</option>
                </select>
            </div>

            {errorMsg && (
                <div className="p-6 pb-0">
                    <ErrorState 
                        title="Live Sync Paused"
                        message={errorMsg}
                        retry={() => { setErrorMsg(null); fetchLiveRankings(); }}
                    />
                </div>
            )}

            <div className="bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between">
                {ctx && ctx.rank ? (
                    <div className="flex flex-wrap items-center gap-4">
                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-widest flex items-center">
                            Your Active Rank <Badge variant="neutral" className="ml-2">#{ctx.rank}</Badge>
                        </span>
                        {ctx.gap_to_next > 0 && (
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                                <Badge variant="pending" className="mr-1">+${(ctx.gap_to_next || 0).toLocaleString()}</Badge> to pass #{ctx.rank - 1}
                            </span>
                        )}
                        {ctx.rank === 1 && (
                            <Badge variant="active" className="text-brand-gold bg-brand-gold/10 border-brand-gold/20">
                                Institutional Leader
                            </Badge>
                        )}
                    </div>
                ) : (
                    <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                        No rank active — waiting for telemetry
                    </div>
                )}
            </div>

            {isLoading && rankings.length === 0 ? (
                <div className="p-8 flex justify-center"><LoadingSpinner /></div>
            ) : rankings.length === 0 ? (
                <div className="p-12">
                    <EmptyState
                        title="Awaiting Production Data"
                        description="No Leaderboard Activity Yet. Rankings will compile immediately upon initial placements."
                        icon={<TrendingUp className="w-6 h-6 text-slate-400" />}
                    />
                </div>
            ) : (
                <div className="overflow-x-auto">
                    <table className="min-w-full text-sm text-left align-middle text-slate-700 border-collapse">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                            <tr>
                                <th className="px-6 py-4 text-left">Rank</th>
                                <th className="px-6 py-4 text-left">Agent Name</th>
                                <th className="px-6 py-4 text-right">Deals</th>
                                <th className="px-6 py-4 text-right text-brand-navy">Estimated Production</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-slate-200">
                            {rankings.map((p: LeaderboardRanking) => {
                                const isMe = user?.id === p.agent_id;
                                const diff = rankDiffs[p.agent_id] || 0;
                                const isNew = diff === 'NEW';
                                const isUp = !isNew && (diff as number) > 0;
                                const isDown = !isNew && (diff as number) < 0;

                                let highlightClass = isMe ? "bg-slate-50/80 shadow-inner" : "";
                                if (isNew) highlightClass = "bg-brand-navy/5 border-l-2 border-brand-navy";
                                if (isUp) highlightClass = "bg-emerald-50 border-l-2 border-emerald-500";
                                if (isDown) highlightClass = "bg-rose-50 border-l-2 border-rose-500";

                                return (
                                    <tr key={p.agent_id} className={`${highlightClass} hover:bg-slate-50/40 transition-colors duration-500 border-b border-slate-100 last:border-0`}>
                                        <td className="px-6 py-4 text-sm font-black text-slate-800 relative">
                                            {isMe && <div className="absolute left-0 top-0 bottom-0 w-1 bg-brand-navy shadow-[0_0_8px_rgba(15,23,42,0.3)]"></div>}
                                            <span className="flex items-center">
                                                #{p.rank}
                                                {isNew && <Badge variant="info" className="ml-3 hidden sm:inline-flex">Active</Badge>}
                                                {isUp && <Badge variant="active" className="ml-3 hidden sm:inline-flex"><TrendingUp className="w-3 h-3 mr-0.5" /> {diff}</Badge>}
                                                {isDown && <Badge variant="issue" className="ml-3 hidden sm:inline-flex"><TrendingDown className="w-3 h-3 mr-0.5" /> {Math.abs(diff as number)}</Badge>}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-sm font-bold text-brand-navy min-w-[120px]">
                                            {p.first_name} {p.last_name}
                                            {isMe && <Badge variant="neutral" className="ml-2">You</Badge>}
                                        </td>
                                        <td className="px-6 py-4 text-sm font-semibold text-slate-500 text-right">
                                            {p.deals_count || 0}
                                        </td>
                                        <td className="px-6 py-4 text-sm font-black text-brand-navy border-l border-slate-50 text-right">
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

    if (isLoading) return <div className="p-12 border rounded-xl flex justify-center"><LoadingSpinner /></div>;
    if (isError) return (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 mt-6 p-8">
            <ErrorState title="Telemetry Error" message="Metrics will populate as production is recorded." />
        </div>
    );

    const pd = data || {};
    const sources = (pd as any).lead_sources || [];

    return (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden mt-6">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50">
                <h3 className="text-lg font-bold text-brand-navy">Lead Source ROI Attribution</h3>
            </div>
            <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200">
                    <thead className="bg-slate-50">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Source Code</th>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Apps Entered</th>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Placed Premium</th>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Paid Commissions</th>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Placement Rate</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-slate-200">
                        {sources.length === 0 ? (
                            <tr>
                                <td colSpan={5} className="p-12">
                                    <EmptyState 
                                        title="No Lead Source Metrics Yet" 
                                        description="Data will appear once applications are entered." 
                                        icon={<Target className="w-6 h-6 text-slate-400" />} 
                                    />
                                </td>
                            </tr>
                        ) : (
                            sources.map((s: LeadSourceMetric) => (
                                <tr key={s.source} className="border-b border-slate-100 hover:bg-slate-50/50 transition-colors">
                                    <td className="px-6 py-4 text-sm font-bold text-brand-navy min-w-[120px]">{s.source}</td>
                                    <td className="px-6 py-4 text-sm text-slate-600">{s.deal_count || 0}</td>
                                    <td className="px-6 py-4 text-sm font-semibold text-green-700">${Number(s.placed_premium || 0).toLocaleString()}</td>
                                    <td className="px-6 py-4 text-sm font-medium text-slate-900">${Number(s.paid_commissions || 0).toLocaleString()}</td>
                                    <td className="px-6 py-4 text-sm text-slate-600">{s.placement_rate || 0}%</td>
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

    if (isLoading) return <div className="p-12 border rounded-xl flex justify-center"><LoadingSpinner /></div>;
    if (isError) return (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 mt-6 p-8">
            <ErrorState title="Telemetry Error" message="Metrics will populate as production is recorded." />
        </div>
    );

    const pd = data || {};
    const recruiters = (pd as any).recruiter_performances || [];

    return (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden mt-6">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
                <h3 className="text-lg font-bold text-brand-navy">Recruiter Conversion Metrics</h3>
            </div>
            <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200">
                    <thead className="bg-slate-50">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Recruiter</th>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Assigned</th>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Hired / Contracted</th>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Contact Rate</th>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Qualification Rate</th>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Hire Rate</th>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Contracted Rate</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-slate-200">
                        {recruiters.length === 0 ? (
                            <tr>
                                <td colSpan={7} className="p-12">
                                    <EmptyState 
                                        title="No Recruiter Metrics Yet" 
                                        description="Activity flows will be tabulated as recruiting pipeline progresses." 
                                        icon={<Users className="w-6 h-6 text-slate-400" />} 
                                    />
                                </td>
                            </tr>
                        ) : (
                            recruiters.map((r: RecruiterPerformance) => (
                                <tr key={r.recruiter_id} className="border-b border-slate-100 hover:bg-slate-50/50 transition-colors">
                                    <td className="px-6 py-4 text-sm font-bold text-brand-navy min-w-[120px]">{r.recruiter_name}</td>
                                    <td className="px-6 py-4 text-sm text-slate-600">{r.assigned_count || 0}</td>
                                    <td className="px-6 py-4 text-sm font-semibold text-slate-900 min-w-[120px]">{r.hired_count || 0} <span className="text-xs text-slate-400 font-normal">/ {r.contracted_count || 0}</span></td>
                                    <td className="px-6 py-4 text-sm text-slate-600">{r.contact_rate || 0}%</td>
                                    <td className="px-6 py-4 text-sm text-slate-600">{r.qualification_rate || 0}%</td>
                                    <td className="px-6 py-4 text-sm text-slate-600">{r.hire_rate || 0}%</td>
                                    <td className="px-6 py-4 text-sm text-slate-600">{r.contracted_rate || 0}%</td>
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

    if (isLoading) return <div className="p-12 border rounded-xl flex justify-center"><LoadingSpinner /></div>;
    if (isError) return null;

    const pd = data || {};
    const me = (pd as any).agent_performances?.[0]; // If AGENT, returning array of 1

    if (!me) return (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-8">
            <EmptyState 
                title="Personal Performance"
                description="No production logged for this period. Start entering deals to build your score!"
                icon={<Target className="w-6 h-6 text-slate-400" />}
            />
        </div>
    );

    return (
        <div className="bg-gradient-to-br from-brand-navy to-slate-900 rounded-xl shadow border border-slate-800 p-8 text-white relative overflow-hidden">
            <div className="absolute top-0 right-0 p-3 opacity-20">
                <svg width="120" height="120" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg>
            </div>
            <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div>
                    <h3 className="text-xl font-bold text-slate-200 mb-1">My Performance Snapshot</h3>
                    <p className="text-xs font-semibold text-brand-gold uppercase tracking-widest mb-6">Production V1 Analytics</p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-8">
                        <div>
                            <p className="text-xs text-slate-400 font-medium mb-1 uppercase tracking-wide">Composite Score</p>
                            <p className="text-4xl font-black text-white">{Number(me.composite_score || 0).toLocaleString()}</p>
                        </div>
                        <div>
                            <p className="text-xs text-slate-400 font-medium mb-1 uppercase tracking-wide">Placed Premium</p>
                            <p className="text-3xl font-bold text-green-400">${Number(me.placed_premium || 0).toLocaleString()}</p>
                        </div>
                        <div>
                            <p className="text-xs text-slate-400 font-medium mb-1 uppercase tracking-wide">Paid Commissions</p>
                            <p className="text-3xl font-bold text-white">${Number(me.paid_commissions || 0).toLocaleString()}</p>
                        </div>
                        <div>
                            <p className="text-xs text-slate-400 font-medium mb-1 uppercase tracking-wide">Placement / Persistency</p>
                            <p className="text-2xl font-semibold text-slate-200">{Number(me.placement_rate || 0).toLocaleString()}% <span className="text-slate-500 mx-1">/</span> {Number(me.persistency_rate || 0).toLocaleString()}%</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
