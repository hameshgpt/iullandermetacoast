import * as React from 'react';
import { StatCard } from '@/components/ui/stat-card';
import { Badge } from '@/components/ui/badge';
import { DashboardResponseDto } from '@/lib/validators/dashboards';
import { DollarSign, ShieldCheck, Trophy, Crown, Target, Activity, Star } from 'lucide-react';
import { AgencyRecordsPanel } from '@/components/dashboards/agency-records-panel';
import { LiveWinTicker } from '@/components/dashboards/live-win-ticker';
import { TopProducerCard } from '@/components/dashboards/top-producer-card';
import { PersonalPerformancePace } from '@/components/dashboards/performance-tables';
import Link from 'next/link';

export function AgentDashboard({ user, data }: { user: any, data: DashboardResponseDto }) {
    const kpis = data.kpi_summary;
    const recents = data.recent_applications || [];
    const rankings = data.premium_by_agent || [];
    
    let myRankString = 'No Rank Yet';
    let gapToNext = 'Close your first deal to enter rankings';

    const myRankIdx = rankings.findIndex((r: any) => r.agent_id === user.id);
    
    let gapToLeader = 'System Leader';
    let gapToNextNum = '$0';

    if (myRankIdx !== -1 && (kpis.written_deal_count > 0 || kpis.placed_deal_count > 0)) {
        myRankString = `#${myRankIdx + 1}`;
        if (myRankIdx > 0 && rankings[myRankIdx - 1]) {
            const diffNext = rankings[myRankIdx - 1].total - rankings[myRankIdx].total;
            gapToNextNum = `$${diffNext.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
            gapToNext = `${gapToNextNum} to surpass ${rankings[myRankIdx - 1].agent_name.split(' ')[0]}`;
        } else if (myRankIdx === 0) {
            gapToNext = 'System Leader';
        }

        if (myRankIdx > 0 && rankings[0]) {
            const diffLeader = rankings[0].total - rankings[myRankIdx].total;
            gapToLeader = `$${diffLeader.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
        }
    }

    return (
        <div className="space-y-8 fade-in">
            <LiveWinTicker />
            
            {/* ACHIEVEMENT BANNER & MILESTONE (Dynamic Surfacing) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-gradient-to-r from-indigo-500 to-purple-600 rounded-xl p-5 shadow flex items-center gap-4 text-white transform transition-all hover:scale-[1.01]">
                    <div className="p-3 bg-white/20 rounded-full backdrop-blur-sm">
                        <Trophy className="w-8 h-8 text-yellow-300" />
                    </div>
                    <div>
                        <h4 className="text-[10px] font-bold uppercase tracking-widest text-indigo-100 mb-0.5">Recent Achievement</h4>
                        <p className="text-sm font-bold">First Deal Placed • Fast Start Bonus</p>
                    </div>
                </div>

                <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 flex flex-col justify-center">
                    <div className="flex justify-between items-end mb-2">
                        <div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">Next Milestone</p>
                            <p className="text-sm font-bold text-slate-800">$100k Producer Club</p>
                        </div>
                        <p className="text-sm font-bold text-indigo-600">{Math.min(100, Math.round(((kpis.written_premium || 0) / 100000) * 100))}%</p>
                    </div>
                    <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div 
                            className="h-full bg-indigo-500 rounded-full transition-all duration-1000 relative overflow-hidden" 
                            style={{ width: `${Math.min(100, ((kpis.written_premium || 0) / 100000) * 100)}%` }}
                        >
                            <div className="absolute inset-0 bg-white/20 w-full animate-pulse"></div>
                        </div>
                    </div>
                    <p className="text-[10px] font-bold text-slate-400 mt-2 text-right">
                        ${(100000 - (kpis.written_premium || 0) > 0 ? 100000 - (kpis.written_premium || 0) : 0).toLocaleString()} AP remaining
                    </p>
                </div>
            </div>

            <PersonalPerformancePace />

            {/* PERFORMANCE KPIs */}
            {kpis.written_deal_count === 0 && kpis.placed_deal_count === 0 ? (
                <div className="bg-brand-navy rounded-xl p-10 text-white text-center shadow-md relative overflow-hidden my-8">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-brand-blue rounded-full blur-3xl opacity-30 -mr-20 -mt-20 pointer-events-none"></div>
                    <div className="relative z-10 max-w-lg mx-auto">
                        <h2 className="text-2xl font-bold mb-3">No production yet</h2>
                        <p className="text-brand-accent mb-8">Start by creating your first application to initialize your metrics and join the leaderboard.</p>
                        <Link href="/clients/new" className="inline-block bg-emerald-500 hover:bg-emerald-400 text-white font-bold px-8 py-3 rounded-lg transition-colors shadow-lg">
                            → Add Client
                        </Link>
                    </div>
                </div>
            ) : (
                <div className="space-y-6">
                    {/* PRIMARY ROW — Top Level Reality */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <StatCard 
                            title="Annual Premium Written" 
                            value={`$${(kpis.written_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                            icon={<DollarSign />} 
                            accentColor="primary"
                            size="large"
                            description={`${(kpis.placed_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })} Placed In-Force`}
                        />
                        <StatCard 
                            title="Deals Closed" 
                            value={kpis.written_deal_count.toLocaleString()} 
                            icon={<ShieldCheck />} 
                            accentColor="secondary"
                            size="large"
                            description={`${kpis.placed_deal_count} fully placed & paid`}
                        />
                        <StatCard 
                            title="Current Rank" 
                            value={myRankString} 
                            icon={<Trophy />} 
                            accentColor="neutral"
                            size="large"
                            description={gapToNext || 'System Wide Leaderboard'}
                        />
                    </div>

                    {/* SECONDARY ROW — Personal Bests */}
                    <div>
                        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3 pl-1">Personal Records</h3>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between shadow-sm">
                                <div>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Largest Single Premium</p>
                                    <p className="text-lg font-bold text-brand-navy">${(kpis.largest_single_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                                </div>
                                <Star className="w-8 h-8 text-amber-300 opacity-30" />
                            </div>
                            <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between shadow-sm">
                                <div>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Best Day (Premium)</p>
                                    <p className="text-lg font-bold text-brand-navy">${(kpis.best_day_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                                </div>
                                <Activity className="w-8 h-8 text-emerald-400 opacity-20" />
                            </div>
                            <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between shadow-sm">
                                <div>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Best Month (Premium)</p>
                                    <p className="text-lg font-bold text-brand-navy">${(kpis.best_month_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                                </div>
                                <Crown className="w-8 h-8 text-indigo-400 opacity-20" />
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {data.premium_by_agent && data.premium_by_agent.length > 0 && (
                <div className="my-8">
                    <h3 className="text-sm font-bold text-brand-navy uppercase tracking-widest mb-3 flex items-center gap-2"><Target className="w-4 h-4 text-emerald-500" /> Top Producer This Week</h3>
                    <TopProducerCard agent={data.premium_by_agent[0]} title="Weekly Champion" />
                </div>
            )}

            <AgencyRecordsPanel />

            {/* Pipeline Feed */}
            {recents.length > 0 && (
                <div>
                    <h3 className="text-lg font-bold text-brand-navy mb-4 flex items-center gap-2">
                        <Activity className="w-5 h-5 text-brand-accent" />
                        Recent Deals
                    </h3>
                    <div className="border border-slate-200 bg-white rounded-xl shadow-sm flex flex-col max-w-2xl">
                        <div className="divide-y divide-slate-100">
                            {recents.slice(0, 3).map((app: any) => (
                                <Link key={app.id} href={`/applications/${app.id}`} className="block p-4 hover:bg-slate-50 transition-colors group">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className="font-bold text-slate-900 group-hover:text-brand-navy">{app.first_name} {app.last_name}</p>
                                            <p className="text-xs font-semibold text-slate-500 mt-1">${Number(app.annual_premium || 0).toLocaleString()} • {app.product_type} • {app.status}</p>
                                        </div>
                                        <Badge variant={app.status === 'APPROVED' ? 'active' : app.status === 'DECLINED' ? 'issue' : 'pending'}>
                                            View
                                        </Badge>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </div>
                    {/* THIRD SECTION: PRESSURE MATRIX */}
                    <div className="bg-brand-navy rounded-xl p-6 text-white shadow relative overflow-hidden flex flex-col justify-center mt-6">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500 rounded-full blur-3xl opacity-20 -mr-20 -mt-20 pointer-events-none"></div>
                        <h3 className="text-xs font-black text-indigo-300 uppercase tracking-widest mb-6 z-10 w-full relative">Your Position This Week</h3>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 z-10 relative">
                           <div>
                               <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-1">Rank</p>
                               <p className="text-4xl font-black text-white">{myRankString}</p>
                           </div>
                           <div>
                               <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-1">Gap to Next ({(myRankIdx > 0 && rankings[myRankIdx - 1]) ? '#' + myRankIdx : 'N/A'})</p>
                               <p className="text-3xl font-bold text-rose-400">{gapToNextNum}</p>
                           </div>
                           <div>
                               <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-1">Gap to #1 (System Leader)</p>
                               <p className="text-3xl font-bold text-amber-500">{gapToLeader}</p>
                           </div>
                        </div>
                    </div>

                    {/* FOURTH SECTION: MOMENTUM FEED */}
                    <div className="mt-8">
                       <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-1 mb-3">Live Momentum Feed</h3>
                       <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden divide-y divide-slate-100">
                            {recents.slice(0, 3).map((deal: any, i: number) => (
                                <div key={i} className="p-4 flex items-center justify-between hover:bg-slate-50 transition-colors">
                                     <div className="flex items-center gap-3">
                                          <div className={`w-8 h-8 rounded-full flex items-center justify-center ${i === 0 ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-500'}`}>
                                              <DollarSign className="w-4 h-4" />
                                          </div>
                                          <div>
                                              <p className="text-sm font-bold text-slate-800">+${deal.annual_premium?.toLocaleString() || 0} deal submitted</p>
                                              <p className="text-[10px] font-semibold text-slate-400">{deal.first_name} {deal.last_name} • {deal.status}</p>
                                          </div>
                                     </div>
                                     <span className="text-xs font-bold text-slate-400">{new Date(deal.created_at).toLocaleDateString()}</span>
                                </div>
                            ))}
                            <div className="p-4 flex items-center justify-between bg-indigo-50/50">
                                 <div className="flex items-center gap-3">
                                      <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600">
                                          <Trophy className="w-4 h-4" />
                                      </div>
                                      <p className="text-sm font-bold text-indigo-900">Entering active rank tracking for {new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric'})}</p>
                                 </div>
                                 <span className="text-xs font-bold text-indigo-400">System</span>
                            </div>
                       </div>
                    </div>
                </div>
            )}
        </div>
    );
}
