import * as React from 'react';
import { StatCard } from '@/components/ui/stat-card';
import { Badge } from '@/components/ui/badge';
import { DashboardResponseDto } from '@/lib/validators/dashboards';
import { DollarSign, ShieldCheck, Trophy, Crown, Target, Activity, Star, FileSignature } from 'lucide-react';
import { AgencyRecordsPanel } from '@/components/dashboards/agency-records-panel';
import { LiveWinTicker } from '@/components/dashboards/live-win-ticker';
import { TopProducerCard } from '@/components/dashboards/top-producer-card';
import { PersonalPerformancePace } from '@/components/dashboards/performance-tables';
import { MilestonesPanel } from '@/components/dashboards/milestones-panel';
import { RecordChasePanel } from '@/components/dashboards/record-chase-panel';
import { RecentWinsFeed } from '@/components/dashboards/recent-wins-feed';
import Link from 'next/link';
import { getApplicationDisplayStatus, getApplicationDisplayBadgeVariant } from '@/lib/utils/application-status';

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
            
            {/* MILESTONES */}
            <MilestonesPanel />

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
                <div className="space-y-8">
                    {/* PRIMARY ROW — Top Level Reality */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 lg:gap-6">
                        <StatCard 
                            title="Written Premium" 
                            value={`$${(kpis.written_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                            icon={<DollarSign />} 
                            accentColor="primary"
                            size="large"
                            description={`${(kpis.placed_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })} Placed In-Force`}
                        />
                        <StatCard 
                            title="Paid Commission" 
                            value={`$${(kpis.total_agent_commission || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                            icon={<FileSignature />} 
                            accentColor="success"
                            size="large"
                            description="Finalized & Placed"
                        />
                        <StatCard 
                            title="Estimated Pipeline" 
                            value={`$${(kpis.estimated_pipeline_commission || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                            icon={<DollarSign />} 
                            accentColor="warning"
                            size="large"
                            description="Pending Verification"
                        />
                        <StatCard 
                            title="Written Deals" 
                            value={kpis.written_deal_count.toLocaleString()} 
                            icon={<ShieldCheck />} 
                            accentColor="secondary"
                            size="large"
                            description={`${kpis.placed_deal_count} Placed Deals`}
                        />
                        <StatCard 
                            title="Current Rank" 
                            value={myRankString} 
                            icon={<Trophy />} 
                            accentColor="neutral"
                            size="large"
                            description={gapToNext || 'Live Written Leaderboard'}
                        />
                    </div>

                    {/* SECONDARY ROW — Personal Bests */}
                    <div className="mt-8">
                        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4 pl-1">Personal Records</h3>
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                            <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between shadow-sm col-span-2 lg:col-span-2">
                                <div>
                                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-0.5">Largest Single Premium</p>
                                    <p className="text-lg font-bold text-brand-navy">${(kpis.largest_single_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                                </div>
                                <Star className="w-8 h-8 text-amber-300 opacity-30" />
                            </div>
                            <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col shadow-sm">
                                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-0.5">Best Day (Premium)</p>
                                <p className="text-lg font-bold text-brand-navy">${(kpis.best_day_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                            </div>
                            <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col shadow-sm">
                                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-0.5">Best Week (Premium)</p>
                                <p className="text-lg font-bold text-brand-navy">${(kpis.best_week_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                            </div>
                            <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col shadow-sm">
                                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-0.5">Best Month (Premium)</p>
                                <p className="text-lg font-bold text-brand-navy">${(kpis.best_month_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                            </div>
                            <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col shadow-sm">
                                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-0.5">Most Deals (Day)</p>
                                <p className="text-lg font-bold text-brand-navy">{kpis.most_deals_day || 0}</p>
                            </div>
                            <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col shadow-sm">
                                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-0.5">Most Deals (Week)</p>
                                <p className="text-lg font-bold text-brand-navy">{kpis.most_deals_week || 0}</p>
                            </div>
                            <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col shadow-sm">
                                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-0.5">Most Deals (Month)</p>
                                <p className="text-lg font-bold text-brand-navy">{kpis.most_deals_month || 0}</p>
                            </div>
                        </div>

                        <RecordChasePanel kpis={kpis} />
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
                                            <p className="text-xs font-semibold text-slate-500 mt-1">${Number(app.annual_premium || 0).toLocaleString()} • {app.product_type} • {getApplicationDisplayStatus(app)}</p>
                                        </div>
                                        <Badge variant={getApplicationDisplayBadgeVariant(app)}>
                                            {getApplicationDisplayStatus(app)}
                                        </Badge>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </div>
                </div>
            )}
            
            {/* THIRD SECTION: PRESSURE MATRIX */}
            <div className="bg-brand-navy rounded-xl p-6 md:p-8 text-white shadow relative overflow-hidden flex flex-col justify-center mt-6">
                <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500 rounded-full blur-3xl opacity-20 -mr-20 -mt-20 pointer-events-none"></div>
                <h3 className="text-xs font-extrabold text-indigo-300 uppercase tracking-widest mb-6 z-10 w-full relative drop-shadow-sm">Your Live Written Leaderboard Position</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-8 z-10 relative">
                   <div className="flex flex-col gap-1">
                       <p className="text-slate-400 text-[10px] md:text-xs font-bold uppercase tracking-wider">Rank</p>
                       <p className="text-3xl md:text-4xl font-extrabold text-white">{myRankString}</p>
                   </div>
                   <div className="flex flex-col gap-1">
                       <p className="text-slate-400 text-[10px] md:text-xs font-bold uppercase tracking-wider">Gap to Next</p>
                       <p className="text-2xl md:text-3xl font-bold text-rose-400 break-words">{gapToNextNum}</p>
                   </div>
                   <div className="flex flex-col gap-1">
                       <p className="text-slate-400 text-[10px] md:text-xs font-bold uppercase tracking-wider">Gap to #1 <span>{(myRankIdx > 0 && rankings[myRankIdx - 1]) ? '(Leader)' : ''}</span></p>
                       <p className="text-2xl md:text-3xl font-bold text-amber-500 break-words">{gapToLeader}</p>
                   </div>
                   <div className="flex flex-col gap-1">
                       <p className="text-slate-400 text-[10px] md:text-xs font-bold uppercase tracking-wider">Best Rank Month</p>
                       <p className="text-xl md:text-2xl font-bold text-indigo-300">N/A</p>
                   </div>
                </div>
            </div>

            {/* FOURTH SECTION: RECENT WINS FEED */}
            <div className="mt-8">
               <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-1 mb-3">Recent Wins</h3>
               <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                    <RecentWinsFeed />
               </div>
            </div>
        </div>
    );
}
