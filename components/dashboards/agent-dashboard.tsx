import * as React from 'react';
import { StatCard } from '@/components/ui/stat-card';
import { ActionCard } from '@/components/ui/action-card';
import { Badge } from '@/components/ui/badge';
import { DashboardResponseDto } from '@/lib/validators/dashboards';
import { DollarSign, ShieldCheck, HandCoins, Users, FileSignature, Target, Activity } from 'lucide-react';
import { AgencyRecordsPanel } from '@/components/dashboards/agency-records-panel';
import { LiveWinTicker } from '@/components/dashboards/live-win-ticker';
import { TopProducerCard } from '@/components/dashboards/top-producer-card';
import { PersonalPerformancePace } from '@/components/dashboards/performance-tables';
import Link from 'next/link';

export function AgentDashboard({ user, data }: { user: any, data: DashboardResponseDto }) {
    const kpis = data.kpi_summary;
    const cvs = data.conversion_metrics;
    const queues = data.queue_summary;
    const recents = data.recent_applications || [];

    return (
        <div className="space-y-8 fade-in">
            <LiveWinTicker />
            
            <PersonalPerformancePace />

            <AgencyRecordsPanel />
            
            {data.premium_by_agent && data.premium_by_agent.length > 0 && (
                <div className="mb-2">
                    <h3 className="text-sm font-bold text-brand-navy uppercase tracking-widest mb-3 flex items-center gap-2"><Target className="w-4 h-4 text-emerald-500" /> Top Producer This Week</h3>
                    <TopProducerCard agent={data.premium_by_agent[0]} title="Weekly Champion" />
                </div>
            )}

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
                    {/* PRIMARY ROW — Money, Performance, Action */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <StatCard 
                            title="Annual Premium" 
                            value={`$${(kpis.placed_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                            icon={<DollarSign />} 
                            accentColor="primary"
                            size="large"
                            trendVariant="up"
                            description="Placed In-Force"
                        />
                        <StatCard 
                            title="Earnings" 
                            value={`$${(kpis.paid_commission || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                            icon={<HandCoins />} 
                            accentColor="success"
                            size="large"
                            trendVariant="up"
                            description="This Month"
                        />
                        <StatCard 
                            title="Deals Closed" 
                            value={kpis.placed_deal_count.toLocaleString()} 
                            icon={<ShieldCheck />} 
                            accentColor="secondary"
                            size="large"
                            description={`${kpis.written_deal_count} written`}
                        />
                    </div>

                    {/* SECONDARY ROW — Pipeline metrics, muted */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="bg-white rounded-xl border border-slate-200/60 p-4 shadow-sm">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Written Premium</p>
                            <p className="text-lg font-bold text-slate-700">${(kpis.written_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                        </div>
                        <div className="bg-white rounded-xl border border-slate-200/60 p-4 shadow-sm">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Active Policies</p>
                            <p className="text-lg font-bold text-slate-700">{(kpis.policies_in_force || 0).toLocaleString()}</p>
                        </div>
                        <div className="bg-white rounded-xl border border-slate-200/60 p-4 shadow-sm">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Pitch Rate</p>
                            <p className="text-lg font-bold text-slate-700">{cvs.leads_to_apps_ratio.toFixed(1)}%</p>
                        </div>
                        <div className="bg-white rounded-xl border border-slate-200/60 p-4 shadow-sm">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Close Rate</p>
                            <p className="text-lg font-bold text-slate-700">{cvs.apps_to_policies_ratio.toFixed(1)}%</p>
                        </div>
                    </div>
                </div>
            )}

            {/* Today's Focus */}
            <div>
                <h3 className="text-lg font-bold text-brand-navy mb-4 flex items-center gap-2">
                    <Activity className="w-5 h-5 text-brand-accent" />
                    Today&apos;s Focus
                </h3>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-6">
                        <ActionCard 
                            title="Underwriting Follow-ups"
                            count={queues.underwriting_referrals}
                            href="/applications?queue=underwriting"
                            urgency={queues.underwriting_referrals > 0 ? 'high' : 'low'}
                        />
                        <ActionCard 
                            title="Post-Dated Confirmations"
                            count={queues.post_dated_applications}
                            href="/applications?queue=postdated"
                            urgency={queues.post_dated_applications > 0 ? 'medium' : 'low'}
                        />
                    </div>
                    {/* Recent Activity */}
                    <div className="lg:col-span-1 border border-slate-200 bg-white rounded-xl shadow-sm flex flex-col">
                        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50 rounded-t-xl">
                            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider">Recent Apps</h3>
                            <Link href="/applications" className="text-xs text-brand-navy hover:underline font-bold bg-white px-2 py-1 rounded shadow-sm border border-slate-200">View all</Link>
                        </div>
                        <div className="flex-1 overflow-y-auto max-h-[180px]">
                            {recents.length === 0 ? (
                                <div className="p-6 flex flex-col items-center justify-center text-center h-full">
                                    <p className="text-sm font-medium text-slate-500 mb-3">No applications submitted yet.</p>
                                    <Link href="/clients/new" className="text-sm font-bold text-brand-accent hover:text-brand-navy underline transition-colors">Add First Client To Begin</Link>
                                </div>
                            ) : (
                                <div className="divide-y divide-slate-100">
                                    {recents.map((app: any) => (
                                        <Link key={app.id} href={`/applications/${app.id}`} className="block p-3 hover:bg-slate-50 transition-colors group">
                                            <div className="flex items-start justify-between">
                                                <div>
                                                    <p className="font-bold text-slate-900 line-clamp-1 group-hover:text-brand-navy">{app.first_name} {app.last_name}</p>
                                                    <p className="text-xs font-semibold text-slate-500 mt-0.5">${Number(app.annual_premium || 0).toLocaleString()} • {app.product_type}</p>
                                                </div>
                                                <Badge variant={app.status === 'APPROVED' ? 'active' : app.status === 'DECLINED' ? 'issue' : 'pending'}>
                                                    {app.status}
                                                </Badge>
                                            </div>
                                        </Link>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

        </div>
    );
}
