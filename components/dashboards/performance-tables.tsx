import * as React from 'react';
import { usePerformanceMetrics } from '@/hooks/use-performance';
import { useUser } from '@/hooks/use-user';
import { LoadingSpinner } from '../ui/loading-spinner';
import { ErrorState } from '../ui/error-state';

export function AgentPerformanceTable() {
    const { data: user } = useUser();
    const [period, setPeriod] = React.useState('week');
    // Poll the edge every 5 seconds for live rank movement
    const { data, isLoading, isError } = usePerformanceMetrics(period as any, 5000);

    const [prevRanks, setPrevRanks] = React.useState<Record<string, number>>({});
    const [rankDiffs, setRankDiffs] = React.useState<Record<string, number | 'NEW'>>({});

    const pd = (data as any)?.data || {};
    const performances = pd.agent_performances || [];

    React.useEffect(() => {
        if (!performances || performances.length === 0) return;
        
        const currentRanks: Record<string, number> = {};
        const newDiffs: Record<string, number | 'NEW'> = {};
        let hasChanges = false;

        performances.forEach((p: any, idx: number) => {
            currentRanks[p.agent_id] = idx;
            if (prevRanks[p.agent_id] !== undefined) {
                const diff = prevRanks[p.agent_id] - idx; // oldRank - newRank (positive means improved)
                if (diff !== 0) {
                    newDiffs[p.agent_id] = diff;
                    hasChanges = true;
                }
            } else if (Object.keys(prevRanks).length > 0) {
                newDiffs[p.agent_id] = 'NEW';
                hasChanges = true;
            }
        });

        setPrevRanks(currentRanks);

        if (hasChanges) {
            setRankDiffs(prev => ({ ...prev, ...newDiffs }));
            
            // Clean up highlight classes smoothly after 2 seconds
            setTimeout(() => {
                setRankDiffs(prev => {
                    const next = { ...prev };
                    Object.keys(newDiffs).forEach(id => delete next[id]);
                    return next;
                });
            }, 2000);
        }
    }, [performances]);

    return (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
                <h3 className="text-lg font-bold text-brand-navy">Global Agent Leaderboard</h3>
                <select 
                    value={period}
                    onChange={(e) => setPeriod(e.target.value)}
                    className="ml-4 text-xs font-bold text-brand-navy uppercase tracking-widest bg-white border border-slate-200 rounded-md py-1.5 px-3 focus:outline-none focus:ring-2 focus:ring-brand-blue shadow-sm"
                >
                    <option value="week">Weekly</option>
                    <option value="month">Monthly</option>
                    <option value="all_time">All-Time</option>
                </select>
            </div>
            <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200">
                    <thead className="bg-slate-50">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Rank</th>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Agent Name</th>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Written / Placed Premium</th>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Paid Commissions</th>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Placement Rate</th>
                            <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Persistency</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-slate-200">
                        {performances.length === 0 ? (
                            <tr><td colSpan={6} className="px-6 py-8 text-center text-sm font-bold tracking-widest uppercase text-slate-400">No production yet — closed deals map automatically to rank.</td></tr>
                        ) : (
                            performances.map((p: any, idx: number) => {
                                const isMe = user?.id === p.agent_id;
                                let gapToNext = null;
                                if (isMe && idx > 0 && performances[0]) {
                                    const diff = performances[0].written_premium - p.written_premium;
                                    gapToNext = <span className="ml-2 text-[10px] text-amber-700 font-bold bg-amber-100/50 px-2 py-0.5 rounded border border-amber-200">${diff.toLocaleString(undefined, { maximumFractionDigits: 0 })} to reach #1</span>;
                                } else if (isMe && idx === 0) {
                                    gapToNext = <span className="ml-2 text-[10px] text-emerald-700 font-bold bg-emerald-100/50 px-2 py-0.5 rounded border border-emerald-200">System Leader</span>;
                                }

                                const diff = rankDiffs[p.agent_id] || 0;
                                const isNew = diff === 'NEW';
                                const isUp = !isNew && (diff as number) > 0;
                                const isDown = !isNew && (diff as number) < 0;
                                
                                let highlightClass = isMe ? "bg-amber-50/40 border-y-2 border-amber-200" : "border-b border-white/5";
                                
                                if (isNew) highlightClass = "bg-indigo-50/50 border-y border-indigo-200";
                                if (isUp) highlightClass = "bg-emerald-50/50 border-y border-emerald-200";
                                if (isDown) highlightClass = "bg-red-50/50 border-y border-red-200";

                                return (
                                <tr key={p.agent_id} className={`${highlightClass} transition-colors duration-700`}>
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-black text-slate-800 relative">
                                    {isMe && !isUp && !isDown && !isNew && <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-amber-400"></div>}
                                    #{idx + 1}
                                    {isNew && <span className="ml-3 font-bold text-indigo-600 bg-indigo-100/50 px-1.5 py-0.5 rounded border border-indigo-200 uppercase text-[10px] tracking-widest">NEW</span>}
                                    {isUp && <span className="ml-3 font-bold text-emerald-600 bg-emerald-100/50 px-1.5 py-0.5 rounded border border-emerald-200">↑ +{diff}</span>}
                                    {isDown && <span className="ml-3 font-bold text-red-600 bg-red-100/50 px-1.5 py-0.5 rounded border border-red-200">↓ {Math.abs(diff as number)}</span>}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-brand-navy">
                                    {p.agent_name}
                                    {isMe && <span className="ml-2 text-[9px] bg-brand-navy text-white px-2 py-[2px] rounded uppercase tracking-widest shadow-sm">You</span>}
                                    {idx === 0 && <span className="ml-2 text-[9px] bg-gradient-to-r from-amber-400 to-yellow-500 text-amber-950 px-2 py-[2px] rounded uppercase tracking-widest shadow-sm font-black inline-flex items-center gap-1">Top Producer</span>}
                                    {gapToNext}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">
                                    <span className="font-semibold text-slate-900">${p.written_premium.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                                    <span className="text-xs ml-1 text-slate-400">/ ${p.placed_premium.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-900">${p.paid_commissions.toLocaleString()}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">{p.placement_rate}% <span className="text-xs text-slate-400">({p.placed_deals}/{p.written_deals})</span></td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">{p.persistency_rate}%</td>
                            </tr>
                        )}))}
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
