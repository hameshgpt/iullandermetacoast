'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { DashboardResponseDto } from '@/lib/validators/dashboards';
import { 
    TrendingUp, UserPlus, ArrowUpRight, 
    CheckCircle2, ChevronDown, ChevronUp, MapPin
} from 'lucide-react';
import { TopProducerCard } from '@/components/dashboards/top-producer-card';
import { AgentPerformanceTable } from '@/components/dashboards/performance-tables';
import { ObservabilityWidget } from '@/components/dashboards/observability-widget';
import Link from 'next/link';

// Typography utilities
const sectionHeaderClass = "text-[15px] font-semibold text-slate-200 mb-4 tracking-tight";
const labelClass = "text-[13px] font-medium text-slate-500 mb-1";

function SectionHeading({ title, testId, children }: { title: string, testId?: string, children?: React.ReactNode }) {
    return (
        <div className="flex items-center justify-between mb-5" data-testid={testId}>
            <h3 className={sectionHeaderClass}>{title}</h3>
            {children}
        </div>
    );
}

function QueueRow({ label, count, href, urgency }: { label: string, count: number, href: string, urgency: 'high' | 'medium' | 'low' }) {
    if (count === 0) return null;
    
    const isCritical = urgency === 'high';
    const isWarn = urgency === 'medium';
    
    return (
        <Link href={href} className="flex items-center justify-between py-3 px-4 border-b border-slate-800 last:border-0 hover:bg-slate-800/40 transition-colors group">
            <div className="flex items-center gap-3">
                <div className={`w-1.5 h-1.5 rounded-full ${isCritical ? 'bg-rose-500' : isWarn ? 'bg-amber-400' : 'bg-slate-600'}`} />
                <span className="text-[14px] font-medium text-slate-300 group-hover:text-slate-100 transition-colors">{label}</span>
            </div>
            <div className="flex items-center gap-3">
                <span className={`text-[13px] font-semibold ${isCritical ? 'text-rose-400' : isWarn ? 'text-amber-300' : 'text-slate-500'}`}>
                    {count} {count === 1 ? 'item' : 'items'}
                </span>
                <ArrowUpRight className="w-4 h-4 text-slate-600 group-hover:text-slate-400 transition-colors" />
            </div>
        </Link>
    );
}

export function AdminDashboard({ user, data }: { user: any, data: DashboardResponseDto }) {
    const kpis = data.kpi_summary;
    const admin = data.admin_metrics;

    const { data: excQuery } = useQuery({
        queryKey: ['admin-exceptions'],
        queryFn: () => apiClient<any>('/api/admin/exceptions'),
        refetchInterval: 30000
    });

    const exc = excQuery?.data?.stats || { unassignedCandidates: 0, untouchedNew: 0, staleQualified: 0, staleLicensing: 0, disabledOwners: 0 };
    
    const hasQueueItems = (
        data.queue_summary.needs_review_commissions > 0 ||
        data.queue_summary.underwriting_referrals > 0 ||
        data.queue_summary.post_dated_applications > 0 ||
        data.queue_summary.reconciliation_imports > 0 ||
        data.queue_summary.pending_ops_verification > 0 ||
        exc.disabledOwners > 0
    );

    const [recruitingExpanded, setRecruitingExpanded] = React.useState(false);

    // Helpers
    const formatMoney = (val: number) => '$' + (val || 0).toLocaleString(undefined, { maximumFractionDigits: 0 });
    const formatSmallMoney = (val: number) => '$' + (val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    
    return (
        <div className="space-y-16 fade-in pb-24 -mx-4 px-4 sm:-mx-8 sm:px-8 pt-6 min-h-screen" data-testid="admin-command-center">

            {/* ═════════ ZONE 1: TRUE HERO ═════════ */}
            <section className="mb-8">
                <SectionHeading title="Executive Overview" testId="zone1-finance" />
                <div className="mb-6">
                    <ObservabilityWidget />
                </div>
                <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 overflow-hidden">
                    {/* Primary Meta-Row */}
                    <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-800 bg-slate-900">
                        <div className="p-8 lg:p-10 flex flex-col justify-center">
                            <div className={labelClass}>Written Premium</div>
                            <div className="text-4xl lg:text-6xl font-normal tracking-tight text-slate-100">
                                {formatMoney(kpis.written_premium)}
                            </div>
                            <div className="mt-3 text-sm font-medium text-emerald-400 flex items-center gap-1.5">
                                <TrendingUp className="w-3.5 h-3.5"/> Active Pipeline
                            </div>
                        </div>
                        <div className="p-8 lg:p-10 flex flex-col justify-center bg-slate-950/30">
                            <div className={labelClass}>Agency Gross</div>
                            <div className="text-3xl lg:text-5xl font-normal tracking-tight text-slate-200">
                                {formatMoney(kpis.total_agency_gross_commission || 0)}
                            </div>
                        </div>
                    </div>
                    
                    {/* Secondary Data Strip */}
                    <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-slate-800 border-t border-slate-800 bg-slate-950/40">
                        <div className="p-5 lg:p-6">
                            <div className="text-[12px] font-medium text-slate-500 mb-1">Net Margin</div>
                            <div className="text-xl font-medium tracking-tight text-slate-200">{formatMoney(kpis.total_agency_override || 0)}</div>
                            <div className="mt-1 text-[11px] font-medium text-slate-500">{kpis.profit_margin_pct?.toFixed(1) || '0.0'}% margin</div>
                        </div>
                        <div className="p-5 lg:p-6">
                            <div className="text-[12px] font-medium text-slate-500 mb-1">Paid Commission</div>
                            <div className="text-xl font-medium tracking-tight text-emerald-400">{formatMoney(kpis.paid_commission)}</div>
                        </div>
                        <div className="p-5 lg:p-6">
                            <div className="text-[12px] font-medium text-slate-500 mb-1">Post-Dated Premium</div>
                            <div className="text-xl font-medium tracking-tight text-amber-300">{formatMoney(kpis.post_dated_premium)}</div>
                        </div>
                        <div className="p-5 lg:p-6">
                            <div className="text-[12px] font-medium text-slate-500 mb-1">Chargebacks</div>
                            <div className={`text-xl font-medium tracking-tight ${kpis.chargeback_count > 0 ? 'text-rose-400' : 'text-slate-200'}`}>
                                {(kpis.chargeback_count || 0).toString()}
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* ═════════ ZONE 2: ACTION INBOX ═════════ */}
            <section className="mb-12">
                <SectionHeading title="Action Required" testId="zone2-queue" />
                {!hasQueueItems && (!admin?.alerts || admin.alerts.length === 0) ? (
                    <div className="flex items-center gap-3 p-4 bg-emerald-900/20 border border-emerald-800/40 rounded-xl">
                        <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                        <span className="text-[13px] font-medium text-emerald-300">Inbox Zero — All operational queues are clear.</span>
                    </div>
                ) : (
                    <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 overflow-hidden">
                        {(admin?.alerts || []).map((alert: any, idx: number) => (
                             <Link key={'alert'+idx} href={alert.link_target} className={`flex items-center justify-between py-3.5 px-4 border-b border-slate-800 transition-colors group ${alert.type === 'CRITICAL' ? 'bg-rose-950/30 hover:bg-rose-950/50' : 'bg-amber-950/20 hover:bg-amber-950/30'}`}>
                                <div className="flex items-center gap-3">
                                    <div className={`w-1.5 h-1.5 rounded-full ${alert.type === 'CRITICAL' ? 'bg-rose-500' : 'bg-amber-500'}`} />
                                    <span className={`text-[14px] font-medium ${alert.type === 'CRITICAL' ? 'text-rose-300' : 'text-amber-300'}`}>{alert.message}</span>
                                </div>
                                <ArrowUpRight className={`w-4 h-4 opacity-50 group-hover:opacity-100 transition-colors ${alert.type === 'CRITICAL' ? 'text-rose-400' : 'text-amber-400'}`} />
                            </Link>
                        ))}
                        
                        <div className="flex flex-col">
                            <QueueRow 
                                label="Needs Comp Review" 
                                count={data.queue_summary.needs_review_commissions || 0} 
                                href="/admin/comp-review" 
                                urgency="high" 
                            />
                            <QueueRow 
                                label="Pending Ops Verification" 
                                count={data.queue_summary.pending_ops_verification || 0} 
                                href="/policies?status=PENDING_OPS_VERIFICATION" 
                                urgency="medium" 
                            />
                            <QueueRow 
                                label="Underwriting Stalled" 
                                count={data.queue_summary.underwriting_referrals || 0} 
                                href="/policies?queue=underwriting" 
                                urgency="medium" 
                            />
                            <QueueRow 
                                label="Post-Dated Action" 
                                count={data.queue_summary.post_dated_applications || 0} 
                                href="/policies?queue=post_dated" 
                                urgency="low" 
                            />
                            <QueueRow 
                                label="Unreconciled Imports" 
                                count={data.queue_summary.reconciliation_imports || 0} 
                                href="/carrier-imports?status=RECONCILIATION_REQUIRED" 
                                urgency="high" 
                            />
                            <QueueRow 
                                label="Disabled User Orphans" 
                                count={exc.disabledOwners || 0} 
                                href="/admin/users" 
                                urgency="medium" 
                            />
                        </div>
                    </div>
                )}
            </section>

            {/* ═════════ ZONE 3: EDITORIAL PERFORMANCE ═════════ */}
            <section className="mb-12">
                <SectionHeading title="Performance & Profitability" testId="zone3-perf" />
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                    
                    {/* Top Producer */}
                    <div className="lg:col-span-4 flex flex-col gap-6">
                        {data.premium_by_agent && data.premium_by_agent.length > 0 ? (
                            <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 p-6 hover:border-slate-700 transition-all">
                                <span className={labelClass + " block"}>Top Producer</span>
                                <div className="text-xl font-semibold text-slate-100 mt-1">{data.premium_by_agent[0].agent_name}</div>
                                <div className="text-2xl font-light text-emerald-400 mt-2">{formatSmallMoney(data.premium_by_agent[0].total)}</div>
                            </div>
                        ) : (
                            <div className="h-full bg-transparent border border-slate-700 border-dashed rounded-2xl p-6 flex items-center justify-center text-slate-500 text-sm">
                                No production data
                            </div>
                        )}
                        <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 overflow-hidden">
                             <AgentPerformanceTable compact={true} />
                        </div>
                    </div>

                    {/* Top Profit Drivers Table */}
                    <div className="lg:col-span-8">
                        {admin?.top_profit_drivers && admin.top_profit_drivers.length > 0 ? (
                            <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 overflow-hidden">
                                <div className="px-6 py-5 border-b border-slate-800 flex items-center justify-between">
                                    <h4 className="text-[14px] font-medium text-slate-300">Profit driver leaderboard</h4>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left align-middle text-slate-300">
                                        <thead className="bg-slate-950/60 border-b border-slate-800">
                                            <tr>
                                                <th className="px-6 py-3.5 text-[12px] font-medium text-slate-500 font-sans tracking-wide">Producer</th>
                                                <th className="px-6 py-3.5 text-[12px] font-medium text-slate-500 font-sans tracking-wide text-right">Written premium</th>
                                                <th className="px-6 py-3.5 text-[12px] font-medium text-slate-500 font-sans tracking-wide text-right">Net margin</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-800">
                                            {admin.top_profit_drivers.slice(0, 5).map((driver) => (
                                                <tr key={driver.agent_id} className="hover:bg-slate-800/40 transition-colors group">
                                                    <td className="px-6 py-4 text-[14px] font-medium text-slate-200">{driver.agent_name}</td>
                                                    <td className="px-6 py-4 text-[14px] text-right font-light tracking-tight text-slate-300">{formatSmallMoney(driver.total_premium)}</td>
                                                    <td className="px-6 py-4 text-[14px] text-right tracking-tight font-medium text-emerald-400">
                                                        {formatSmallMoney(driver.net_override)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                        {admin.top_profit_drivers.length > 5 && (
                                            <tfoot className="bg-slate-950/40">
                                                <tr>
                                                    <td colSpan={3} className="px-6 py-3 text-center">
                                                        <Link href="/reporting/attribution" className="text-[12px] font-medium text-slate-500 hover:text-slate-300 transition-colors">View full analytics &rarr;</Link>
                                                    </td>
                                                </tr>
                                            </tfoot>
                                        )}
                                    </table>
                                </div>
                            </div>
                        ) : (
                            <div className="h-full bg-transparent border border-slate-700 border-dashed rounded-2xl p-6 flex flex-col items-center justify-center text-slate-500 text-sm gap-2">
                                <TrendingUp className="w-6 h-6 opacity-20" />
                                No profit driver data available yet.
                            </div>
                        )}
                    </div>
                </div>
            </section>

            {/* ═════════ 4. UNIFIED ATTRIBUTION ═════════ */}
            <section className="mb-12">
                <SectionHeading title="Attribution Baseline" testId="zone4-attrib" />
                {data.compact_attribution ? (
                    <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 overflow-hidden">
                        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-800">
                            {/* Top Campaign */}
                            <div className="p-6 lg:p-8 hover:bg-slate-800/40 transition-colors">
                                <div className={labelClass}>Best Campaign</div>
                                <div className="text-xl font-semibold tracking-tight text-slate-100 mt-1 truncate">
                                    {data.compact_attribution.top_campaign?.name || 'N/A'}
                                </div>
                                <div className="text-[13px] font-medium text-slate-500 mt-2">
                                    {data.compact_attribution.top_campaign ? formatMoney(data.compact_attribution.top_campaign.premium) + ' Placed Premium' : ''}
                                </div>
                            </div>
                            {/* Top Carrier */}
                            <div className="p-6 lg:p-8 hover:bg-slate-800/40 transition-colors">
                                <div className={labelClass}>Top Previous Carrier</div>
                                <div className="text-xl font-semibold tracking-tight text-slate-100 mt-1 truncate">
                                    {data.compact_attribution.top_carrier?.name || 'N/A'}
                                </div>
                                <div className="text-[13px] font-medium text-slate-500 mt-2">
                                    {data.compact_attribution.top_carrier ? formatMoney(data.compact_attribution.top_carrier.premium) + ' Placed Premium' : ''}
                                </div>
                            </div>
                            {/* Top Combo */}
                            <div className="p-6 lg:p-8 hover:bg-slate-800/40 transition-colors bg-slate-950/30">
                                <div className={labelClass}>Best Campaign × Carrier</div>
                                <div className="text-xl font-semibold tracking-tight text-slate-100 mt-1 truncate">
                                    {data.compact_attribution.best_combo?.campaign || 'N/A'}
                                </div>
                                <div className="text-[13px] font-medium text-slate-400 mt-1 truncate flex items-center gap-1.5">
                                    <MapPin className="w-3.5 h-3.5 opacity-60" />
                                    {data.compact_attribution.best_combo?.carrier || 'N/A'}
                                </div>
                                <div className="text-[13px] font-medium text-slate-500 mt-2">
                                    {data.compact_attribution.best_combo ? formatMoney(data.compact_attribution.best_combo.premium) + ' Placed Premium' : ''}
                                </div>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="p-6 bg-transparent border border-slate-700 border-dashed rounded-2xl text-[13px] text-slate-500 flex items-center justify-center">
                        Attribution data unavailable
                    </div>
                )}
            </section>

            {/* ═════════ 5. PREMIUM ROSTER ═════════ */}
            {admin?.roster && (
                <section className="mb-12">
                    <SectionHeading title="Organization Roster" testId="zone5-team">
                        <span className="text-[13px] font-medium text-slate-500">
                            {admin.roster.active_agents} Active Personnel
                        </span>
                    </SectionHeading>
                    <div className="bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
                         <div className="overflow-x-auto max-h-[350px] overflow-y-auto">
                            <table className="w-full text-left align-middle text-slate-300">
                                <thead className="bg-slate-950/60 sticky top-0 z-10 border-b border-slate-800">
                                    <tr>
                                        <th className="px-6 py-4 text-[12px] font-medium text-slate-500 tracking-wide">Name</th>
                                        <th className="px-6 py-4 text-[12px] font-medium text-slate-500 tracking-wide">Role</th>
                                        <th className="px-6 py-4 text-[12px] font-medium text-slate-500 tracking-wide">Status</th>
                                        <th className="px-6 py-4 text-[12px] font-medium text-slate-500 tracking-wide">Manager</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800">
                                    {admin.roster.users_list.slice(0, 8).map(u => (
                                        <tr key={u.id} className="hover:bg-slate-800/40 transition-colors">
                                            <td className="px-6 py-3.5 text-[14px] font-medium text-slate-200">{u.name}</td>
                                            <td className="px-6 py-3.5 text-[13px] text-slate-400 capitalize">{u.role.toLowerCase()}</td>
                                            <td className="px-6 py-3.5">
                                                <div className="flex items-center gap-2">
                                                    <div className={`w-1.5 h-1.5 rounded-full ${u.status === 'ACTIVE' ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                                                    <span className="text-[13px] text-slate-300 capitalize">{u.status.toLowerCase()}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-3.5 text-[13px] text-slate-400">{u.manager_name}</td>
                                        </tr>
                                    ))}
                                    {admin.roster.users_list.length > 8 && (
                                        <tr className="bg-slate-950/30">
                                            <td colSpan={4} className="px-6 py-3.5 text-center">
                                                <Link href="/admin/users" className="text-[13px] font-medium text-slate-500 hover:text-slate-300 transition-colors">Browse all {admin.roster.users_list.length} network entities &rarr;</Link>
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                         </div>
                     </div>
                </section>
            )}

            {/* ═════════ 6. RECRUITING ═════════ */}
            {admin?.recruiting && (
                <section>
                    <button 
                        onClick={() => setRecruitingExpanded(!recruitingExpanded)}
                        className="w-full flex items-center justify-between bg-transparent border-t border-slate-800/50 pt-5 mt-4 group"
                    >
                        <div className="flex items-center gap-3">
                            <h3 className="text-[14px] font-medium text-slate-400 group-hover:text-slate-200 transition-colors">Recruiting & Pipeline</h3>
                            <span className="text-[12px] text-slate-500">{admin.recruiting.total_applicants} applicants</span>
                        </div>
                        {recruitingExpanded ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
                    </button>
                    
                    {recruitingExpanded && (
                        <div className="mt-6 border border-slate-800 rounded-2xl bg-slate-900 p-8 animate-in slide-in-from-top-2 duration-300 shadow-xl">
                             <div className="grid grid-cols-2 md:grid-cols-6 gap-6 text-center divide-x divide-slate-800">
                                 <div>
                                     <div className="text-2xl font-light text-slate-200">{admin.recruiting.total_applicants.toLocaleString()}</div>
                                     <div className="text-[12px] font-medium text-slate-500 mt-1">Applicants</div>
                                 </div>
                                 <div>
                                     <div className="text-2xl font-light text-slate-200">{admin.recruiting.total_contacted_plus_beyond.toLocaleString()}</div>
                                     <div className="text-[12px] font-medium text-slate-500 mt-1">Contacted</div>
                                 </div>
                                 <div>
                                     <div className="text-2xl font-light text-slate-200">{admin.recruiting.qualified.toLocaleString()}</div>
                                     <div className="text-[12px] font-medium text-slate-500 mt-1">Qualified</div>
                                 </div>
                                 <div>
                                     <div className="text-2xl font-light text-slate-200">{admin.recruiting.hired.toLocaleString()}</div>
                                     <div className="text-[12px] font-medium text-slate-500 mt-1">Hired</div>
                                 </div>
                                 <div>
                                     <div className="text-2xl font-light text-slate-200">{admin.recruiting.awaiting_licensing.toLocaleString()}</div>
                                     <div className="text-[12px] font-medium text-slate-500 mt-1">Licensing</div>
                                 </div>
                                 <div>
                                     <div className="text-2xl font-light text-slate-200">{(admin.recruiting.contracted + admin.recruiting.active).toLocaleString()}</div>
                                     <div className="text-[12px] font-medium text-slate-500 mt-1">Contracted</div>
                                 </div>
                             </div>
                        </div>
                    )}
                </section>
            )}

        </div>
    );
}
