import * as React from 'react';
import { usePerformanceMetrics } from '@/hooks/use-performance';
import { useUser } from '@/hooks/use-user';
import { LoadingSpinner } from '../ui/loading-spinner';
import { ErrorState } from '../ui/error-state';
import { TrendingUp, TrendingDown } from 'lucide-react';

export function AgentPerformanceTable() {
    const { data: user } = useUser();
    const [period, setPeriod] = React.useState('WEEK');
    const [data, setData] = React.useState<{ rankings: any[], currentUserContext: any } | null>(null);
    const [prevRanks, setPrevRanks] = React.useState<Record<string, number>>({});
    const [rankDiffs, setRankDiffs] = React.useState<Record<string, number | 'NEW'>>({});
    const [isLoading, setIsLoading] = React.useState(true);
    const fetchingRef = React.useRef(false);

    const periodMap: any = {
        'DAY': 'today',
        'WEEK': 'this week',
        'MONTH': 'this month',
        'ALL_TIME': 'all time'
    };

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
                        
                        json.rankings.forEach((p: any) => {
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
                            setTimeout(() => {
                                setRankDiffs(rd => {
                                    const next = { ...rd };
                                    Object.keys(newDiffs).forEach(id => delete next[id]);
                                    return next;
                                });
                            }, 1500); // Subtle 1.5s highlight
                        }
                        return currentRanks;
                    });
                }
                setData(json);
            }
        } catch (e) {
            console.error(e);
        } finally {
            setIsLoading(false);
            fetchingRef.current = false;
        }
    };

    React.useEffect(() => {
        // Initial Fetch
        fetchLiveRankings();
        // Polling Engine
        const interval = setInterval(fetchLiveRankings, 5000);
        return () => clearInterval(interval);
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
            
            <div className="bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between">
                {ctx && ctx.rank ? (
                    <div className="flex items-center gap-4">
                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-widest flex items-center">
                            Your Active Rank <span className="text-brand-navy font-black px-2 py-0.5 bg-slate-50 border border-slate-200 shadow-sm rounded ml-2 text-xs">#{ctx.rank}</span>
                        </span>
                        {ctx.gap_to_next > 0 && (
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                                <span className="text-amber-600 bg-amber-50 px-1 py-0.5 rounded border border-amber-100">+${ctx.gap_to_next.toLocaleString()}</span> to pass #{ctx.rank - 1}
                            </span>
                        )}
                        {ctx.rank === 1 && (
                            <span className="text-[10px] font-black text-brand-gold bg-brand-gold/10 px-2 py-0.5 rounded shadow-sm border border-brand-gold/20 uppercase tracking-widest">
                                Institutional Leader
                            </span>
                        )}
                    </div>
                ) : (
                    <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                        No rank active — waiting for telemetry
                    </div>
                )}
            </div>

            <div className="overflow-x-auto">
                <table className="min-w-full text-sm text-left align-middle text-slate-700 border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                        <tr>
                            <th className="px-6 py-4 text-left">Rank</th>
                            <th className="px-6 py-4 text-left">Agent Name</th>
                            <th className="px-6 py-4 text-right">Deals</th>
                            <th className="px-6 py-4 text-right text-brand-navy">Premium Written</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-slate-200">
                        {isLoading && rankings.length === 0 ? (
                            <tr><td colSpan={4} className="px-6 py-8"><LoadingSpinner /></td></tr>
                        ) : rankings.length === 0 ? (
                            <tr><td colSpan={4} className="px-6 py-12 text-center text-sm font-bold tracking-widest uppercase text-slate-400">No production yet — close your first deal to enter rankings</td></tr>
                        ) : (
                            rankings.map((p: any) => {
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
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-black text-slate-800 relative">
                                        {isMe && <div className="absolute left-0 top-0 bottom-0 w-1 bg-brand-navy shadow-[0_0_8px_rgba(15,23,42,0.3)]"></div>}
                                        <span className="flex items-center">
                                            #{p.rank}
                                            {isNew && <span className="ml-3 font-bold text-brand-navy bg-brand-navy/5 border border-brand-navy/20 px-2 py-0.5 rounded text-[10px] tracking-widest shadow-sm uppercase">Active</span>}
                                            {isUp && <span className="ml-3 font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded text-[10px] shadow-sm tracking-widest uppercase flex items-center"><TrendingUp className="w-3 h-3 mr-0.5"/> {diff}</span>}
                                            {isDown && <span className="ml-3 font-bold text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded text-[10px] shadow-sm tracking-widest uppercase flex items-center"><TrendingDown className="w-3 h-3 mr-0.5"/> {Math.abs(diff as number)}</span>}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-brand-navy">
                                        {p.first_name} {p.last_name}
                                        {isMe && <span className="ml-2 text-[9px] bg-white border border-slate-300 text-slate-500 px-2 py-0.5 rounded shadow-sm uppercase tracking-widest">You</span>}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-slate-500 text-right">
                                        {p.deals_count}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-black text-brand-navy border-l border-slate-50 text-right">
                                        ${p.total_premium.toLocaleString()}
                                    </td>
                                </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

export function LeadSourceTable() {
    const { data, isLoading, isError } = usePerformanceMetrics();

    if (isLoading) return <p className="text-gray-400 animate-pulse text-sm">Loading lead sources...</p>;
    if (isError) return (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 mt-6 p-8 text-center">
            <p className="text-sm font-semibold text-slate-500">Metrics will populate as production is recorded.</p>
        </div>
    );
    
    const pd = (data as any)?.data || {};
    const sources = pd.lead_sources || [];

    return (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden mt-6">
            <div className="px-6 py-5 border-b border-slate-100 bg-slate-50">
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
                            <tr><td colSpan={5} className="px-6 py-4 text-center text-sm text-gray-400">No lead source metrics found.</td></tr>
                        ) : (
                            sources.map((s: any, idx: number) => (
                                <tr key={s.source} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-brand-navy">{s.source}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">{s.deal_count}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-green-700">${s.placed_premium.toLocaleString()}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-900">${s.paid_commissions.toLocaleString()}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">{s.placement_rate}%</td>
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

    if (isLoading) return <p className="text-gray-400 animate-pulse text-sm">Loading recruiter metrics...</p>;
    if (isError) return (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 mt-6 p-8 text-center">
            <p className="text-sm font-semibold text-slate-500">Metrics will populate as production is recorded.</p>
        </div>
    );
    
    const pd = (data as any)?.data || {};
    const recruiters = pd.recruiter_performances || [];

    return (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden mt-6">
            <div className="px-6 py-5 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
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
                            <tr><td colSpan={7} className="px-6 py-4 text-center text-sm text-gray-400">No recruiter data found.</td></tr>
                        ) : (
                            recruiters.map((r: any, idx: number) => (
                                <tr key={r.recruiter_id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-brand-navy">{r.recruiter_name}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">{r.assigned_count}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-slate-900">{r.hired_count} <span className="text-xs text-slate-400 font-normal">/ {r.contracted_count}</span></td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">{r.contact_rate}%</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">{r.qualification_rate}%</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">{r.hire_rate}%</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">{r.contracted_rate}%</td>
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

    if (isLoading) return <div className="p-6 border rounded-xl flex justify-center"><LoadingSpinner /></div>;
    if (isError) return null;

    const pd = (data as any)?.data || {};
    const me = pd.agent_performances?.[0]; // If AGENT, returning array of 1

    if (!me) return (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 flex flex-col items-center justify-center text-center">
            <h3 className="text-lg font-bold text-brand-navy">Personal Performance</h3>
            <p className="text-sm text-slate-500 mt-2">No production logged for this period. Start entering deals!</p>
        </div>
    );

    return (
        <div className="bg-gradient-to-br from-brand-navy to-slate-900 rounded-xl shadow border border-slate-800 p-8 text-white relative overflow-hidden">
            <div className="absolute top-0 right-0 p-3 opacity-20">
                <svg width="120" height="120" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
            </div>
            <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div>
                    <h3 className="text-xl font-bold text-slate-200 mb-1">My Performance Snapshot</h3>
                    <p className="text-xs font-semibold text-brand-gold uppercase tracking-widest mb-6">Production V1 Analytics</p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-8">
                        <div>
                            <p className="text-xs text-slate-400 font-medium mb-1 uppercase tracking-wide">Composite Score</p>
                            <p className="text-4xl font-black text-white">{me.composite_score}</p>
                        </div>
                        <div>
                            <p className="text-xs text-slate-400 font-medium mb-1 uppercase tracking-wide">Placed Premium</p>
                            <p className="text-3xl font-bold text-green-400">${me.placed_premium.toLocaleString()}</p>
                        </div>
                        <div>
                            <p className="text-xs text-slate-400 font-medium mb-1 uppercase tracking-wide">Paid Commissions</p>
                            <p className="text-3xl font-bold text-white">${me.paid_commissions.toLocaleString()}</p>
                        </div>
                        <div>
                            <p className="text-xs text-slate-400 font-medium mb-1 uppercase tracking-wide">Placement / Persistency</p>
                            <p className="text-2xl font-semibold text-slate-200">{me.placement_rate}% <span className="text-slate-500 mx-1">/</span> {me.persistency_rate}%</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
