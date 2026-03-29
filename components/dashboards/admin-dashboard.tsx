import * as React from 'react';
import { StatCard } from '@/components/ui/stat-card';
import { ActionCard } from '@/components/ui/action-card';
import { DashboardResponseDto } from '@/lib/validators/dashboards';
import { Globe2, FileSignature, Target, Banknote, ShieldCheck, Users, AlertCircle, TrendingUp, Building2, UserPlus, FileSearch, Trophy, Activity } from 'lucide-react';
import { AgencyRecordsPanel } from '@/components/dashboards/agency-records-panel';
import { LiveWinTicker } from '@/components/dashboards/live-win-ticker';
import { TopProducerCard } from '@/components/dashboards/top-producer-card';
import { AgentPerformanceTable, LeadSourceTable, RecruiterPerformanceTable } from '@/components/dashboards/performance-tables';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';

function SectionHeading({ icon: Icon, title, testId }: { icon: any, title: string, testId?: string }) {
    return (
        <div className="flex items-center gap-3 mb-5" data-testid={testId}>
            <div className="p-2 rounded-lg bg-brand-navy/5">
                <Icon className="w-5 h-5 text-brand-navy" />
            </div>
            <h3 className="text-lg font-extrabold text-brand-navy tracking-tight uppercase">{title}</h3>
            <div className="flex-1 h-px bg-slate-200 ml-2" />
        </div>
    );
}

export function AdminDashboard({ user, data }: { user: any, data: DashboardResponseDto }) {
    const kpis = data.kpi_summary;
    const admin = data.admin_metrics;

    const { data: excQuery } = useQuery({
        queryKey: ['admin-exceptions'],
        queryFn: () => apiClient<any>('/api/admin/exceptions'),
        refetchInterval: 30000 // refresh SLA metrics every 30s
    });
    
    
    const exc = excQuery?.stats || { unassignedCandidates: 0, untouchedNew: 0, staleQualified: 0, staleLicensing: 0, disabledOwners: 0 };
    
    return (
        <div className="space-y-10 fade-in pb-12" data-testid="admin-command-center">
            
            {/* ═══════════════ 0. ACTIVE ALERTS ═══════════════ */}
            {admin?.alerts !== undefined && (
                <section className="mb-8">
                    <SectionHeading icon={AlertCircle} title="Active Alerts" testId="admin-alerts-heading" />
                    {admin.alerts.length === 0 ? (
                        <div className="bg-brand-navy/5 border border-slate-200 rounded-xl p-5 text-center shadow-sm">
                            <ShieldCheck className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                            <h4 className="text-brand-navy font-bold text-sm uppercase tracking-wider">System Nominal</h4>
                            <p className="text-slate-500 text-xs mt-1">All pipelines operational. No active anomalies.</p>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-2">
                            {admin.alerts.map((alert: any, idx: number) => {
                                const isCritical = alert.type === 'CRITICAL';
                                return (
                                    <Link key={idx} href={alert.link_target} className="block group">
                                        <div className={`p-4 rounded-xl border flex items-center justify-between shadow-sm transition-all group-hover:shadow-md ${isCritical ? 'bg-rose-50 border-rose-200 group-hover:bg-rose-100' : 'bg-amber-50 border-amber-200 group-hover:bg-amber-100'}`}>
                                            <div className="flex items-center gap-3">
                                                <div className={`p-2 rounded-lg ${isCritical ? 'bg-rose-100/50' : 'bg-amber-100/50'}`}>
                                                    <AlertCircle className={`w-5 h-5 ${isCritical ? 'text-rose-600' : 'text-amber-600'}`} />
                                                </div>
                                                <div>
                                                    <p className={`text-xs font-bold uppercase tracking-wider mb-0.5 ${isCritical ? 'text-rose-700' : 'text-amber-700'}`}>{alert.type}</p>
                                                    <p className="text-brand-navy font-semibold text-sm">{alert.message}</p>
                                                </div>
                                            </div>
                                            <div className="text-slate-400 group-hover:text-brand-navy transition-colors">
                                                <Target className="w-5 h-5" />
                                            </div>
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    )}
                </section>
            )}

            {/* ═══════════════ A. PRODUCTION ═══════════════ */}
            <section>
                <SectionHeading icon={Globe2} title="Your Production" testId="admin-production-heading" />
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    <StatCard 
                        title="Written Premium (Pipeline)" 
                        value={`$${(kpis.written_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                        icon={<FileSignature />} 
                        accentColor="secondary"
                    />
                    <StatCard 
                        title="Calculated Agent Comm." 
                        value={`$${(kpis.total_agent_commission || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                        icon={<Users />} 
                        accentColor="secondary"
                    />
                    <StatCard 
                        title="Paid Agent Comm. (Settled)" 
                        value={`$${(kpis.paid_commission || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                        icon={<ShieldCheck />} 
                        accentColor="neutral"
                    />
                    <StatCard 
                        title="Calculated Agency Gross" 
                        value={`$${(kpis.total_agency_gross_commission || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                        icon={<Globe2 />} 
                        accentColor="primary"
                    />
                    <StatCard 
                        title="Calculated Net Override" 
                        value={`$${(kpis.total_agency_override || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                        icon={<Banknote />} 
                        accentColor="success"
                    />
                    <StatCard 
                        title="Calculated Profit Margin %" 
                        value={`${kpis.profit_margin_pct?.toFixed(1) || '0.0'}%`} 
                        icon={<TrendingUp />} 
                        accentColor="success"
                    />
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
                    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex items-center justify-between">
                        <div>
                            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Written Deals</p>
                            <p className="text-xl font-bold text-slate-900">{kpis.written_deal_count.toLocaleString()}</p>
                        </div>
                        <FileSearch className="w-8 h-8 text-blue-100" />
                    </div>
                    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex items-center justify-between">
                        <div>
                            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Placed Deals</p>
                            <p className="text-xl font-bold text-slate-900">{kpis.placed_deal_count.toLocaleString()}</p>
                        </div>
                        <ShieldCheck className="w-8 h-8 text-emerald-100" />
                    </div>
                    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex items-center justify-between">
                        <div>
                            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Lifetime Policy Persistency</p>
                            <p className="text-xl font-extrabold text-brand-navy">{data.persistency?.persistency_rate.toFixed(1)}%</p>
                        </div>
                        <TrendingUp className="w-8 h-8 text-brand-light" />
                    </div>
                    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex items-center justify-between">
                        <div>
                            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Premium Retention</p>
                            <p className="text-xl font-extrabold text-emerald-600">{data.persistency?.premium_retention.toFixed(1)}%</p>
                        </div>
                        <Banknote className="w-8 h-8 text-emerald-50" />
                    </div>
                </div>
                {admin?.top_profit_drivers && admin.top_profit_drivers.length > 0 && (
                    <div className="mt-8">
                        <SectionHeading icon={TrendingUp} title="Top Profit Drivers" testId="admin-profit-drivers-heading" />
                        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm text-left align-middle text-slate-600">
                                    <thead className="text-xs text-slate-500 uppercase text-left bg-slate-50 border-b border-slate-200">
                                        <tr>
                                            <th className="px-6 py-3 font-semibold">Agent Name</th>
                                            <th className="px-6 py-3 font-semibold text-right">Total Premium</th>
                                            <th className="px-6 py-3 font-semibold text-right">Agent Commission</th>
                                            <th className="px-6 py-3 font-semibold text-right text-emerald-700">Net Override</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 font-mono text-xs">
                                        {admin.top_profit_drivers.map((driver) => (
                                            <tr key={driver.agent_id} className="hover:bg-slate-50 transition-colors">
                                                <td className="px-6 py-4 font-semibold text-brand-navy font-sans text-sm">{driver.agent_name}</td>
                                                <td className="px-6 py-4 text-right">${driver.total_premium.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                                <td className="px-6 py-4 text-right">${driver.agent_commission.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                                <td className="px-6 py-4 text-right font-bold text-emerald-700">${driver.net_override.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}
            </section>

            {/* ═══════════════ A.5. ANOMALIES & CONTROL ═══════════════ */}
            {admin?.anomaly_metrics && (
                <section>
                    <SectionHeading icon={AlertCircle} title="Anomaly & Control Operations" testId="admin-anomalies-heading" />
                    
                    {/* 1. Queue Health KPIs */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
                        <div className="bg-white rounded-xl shadow-sm border border-rose-200 p-4">
                            <p className="text-xs font-bold text-rose-600 uppercase tracking-wider mb-1">Active Needs Review</p>
                            <p className="text-2xl font-extrabold text-slate-900">{admin.anomaly_metrics.queue_health.active_needs_review.toLocaleString()}</p>
                        </div>
                        <div className="bg-white rounded-xl shadow-sm border border-emerald-200 p-4">
                            <p className="text-xs font-bold text-emerald-600 uppercase tracking-wider mb-1">Resolved (7 Days)</p>
                            <p className="text-2xl font-extrabold text-slate-900">{admin.anomaly_metrics.queue_health.resolved_last_7_days.toLocaleString()}</p>
                        </div>
                        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
                            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Oldest Pending</p>
                            <p className="text-sm font-bold text-slate-900 mt-2">
                                {admin.anomaly_metrics.queue_health.oldest_pending_date 
                                    ? new Date(admin.anomaly_metrics.queue_health.oldest_pending_date).toLocaleDateString() 
                                    : 'None'}
                            </p>
                        </div>
                        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
                            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Avg Resolution Time</p>
                            <p className="text-2xl font-extrabold text-slate-900">
                                {admin.anomaly_metrics.queue_health.avg_resolution_hours !== null 
                                    ? `${admin.anomaly_metrics.queue_health.avg_resolution_hours.toFixed(1)} hrs` 
                                    : 'N/A'}
                            </p>
                        </div>
                    </div>

                    {/* 2. Breakdown and Margin Anomalies */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-5">
                        <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-slate-200">
                            <div className="px-5 py-4 border-b border-slate-100 bg-slate-50 rounded-t-xl">
                                <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wider">Failure Breakdown</h4>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm text-left align-middle text-slate-600">
                                    <thead className="text-[10px] text-slate-400 uppercase bg-white border-b border-slate-100">
                                        <tr>
                                            <th className="px-5 py-3">Reason</th>
                                            <th className="px-5 py-3">Carrier</th>
                                            <th className="px-5 py-3">CRM Product</th>
                                            <th className="px-5 py-3 text-right">Count</th>
                                            <th className="px-5 py-3 text-right">%</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-50">
                                        {admin.anomaly_metrics.failure_breakdown.map((row: any, i: number) => (
                                            <tr key={i} className="hover:bg-slate-50 transition-colors">
                                                <td className="px-5 py-3 font-mono text-[10px] text-rose-600 font-bold">{row.reason}</td>
                                                <td className="px-5 py-3 font-semibold text-slate-700">{row.carrier_name}</td>
                                                <td className="px-5 py-3 font-mono text-[10px]">{row.crm_product_type}</td>
                                                <td className="px-5 py-3 text-right font-bold">{row.count}</td>
                                                <td className="px-5 py-3 text-right text-slate-400">{row.pct.toFixed(1)}%</td>
                                            </tr>
                                        ))}
                                        {admin.anomaly_metrics.failure_breakdown.length === 0 && (
                                            <tr><td colSpan={5} className="px-5 py-6 text-center text-slate-400 italic">No failures detected.</td></tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
                             <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-4">Margin Anomalies</h4>
                             <div className="space-y-3">
                                <div className="flex justify-between items-center p-3 rounded bg-amber-50/50 border border-amber-100">
                                    <span className="text-xs font-semibold text-slate-700">Zero Gross Comm.</span>
                                    <span className="font-mono font-bold text-amber-700">{admin.anomaly_metrics.margin_anomalies.zero_gross}</span>
                                </div>
                                <div className="flex justify-between items-center p-3 rounded bg-amber-50/50 border border-amber-100">
                                    <span className="text-xs font-semibold text-slate-700">Zero Agent Comm.</span>
                                    <span className="font-mono font-bold text-amber-700">{admin.anomaly_metrics.margin_anomalies.zero_agent_comm}</span>
                                </div>
                                <div className="flex justify-between items-center p-3 rounded bg-rose-50 border border-rose-100">
                                    <span className="text-xs font-semibold text-slate-700">Negative Net Spread</span>
                                    <span className="font-mono font-bold text-rose-700">{admin.anomaly_metrics.margin_anomalies.negative_spread}</span>
                                </div>
                             </div>
                        </div>
                    </div>

                    {/* 3. Recent Resolutions */}
                    <div className="bg-white rounded-xl shadow-sm border border-slate-200 mb-8">
                         <div className="px-5 py-4 border-b border-slate-100 bg-slate-50 rounded-t-xl">
                             <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wider">Recent Resolutions</h4>
                         </div>
                         <div className="overflow-x-auto">
                             <table className="w-full text-sm text-left align-middle text-slate-600">
                                 <thead className="text-[10px] text-slate-400 uppercase bg-white border-b border-slate-100">
                                     <tr>
                                         <th className="px-5 py-3">Resolved By</th>
                                         <th className="px-5 py-3">Resolved At</th>
                                         <th className="px-5 py-3">Previous Reason</th>
                                         <th className="px-5 py-3">Carrier</th>
                                         <th className="px-5 py-3">Agent</th>
                                     </tr>
                                 </thead>
                                 <tbody className="divide-y divide-slate-50">
                                     {admin.anomaly_metrics.recent_resolutions.map((res: any, i: number) => (
                                         <tr key={i} className="hover:bg-slate-50 transition-colors">
                                             <td className="px-5 py-3 font-semibold text-brand-navy">{res.resolved_by}</td>
                                             <td className="px-5 py-3 font-mono text-[10px] text-slate-500">{new Date(res.resolved_at).toLocaleString()}</td>
                                             <td className="px-5 py-3 font-mono text-[10px] text-rose-600">{res.previous_reason}</td>
                                             <td className="px-5 py-3 font-semibold">{res.carrier_name}</td>
                                             <td className="px-5 py-3">{res.agent_name}</td>
                                         </tr>
                                     ))}
                                     {admin.anomaly_metrics.recent_resolutions.length === 0 && (
                                         <tr><td colSpan={5} className="px-5 py-6 text-center text-slate-400 italic">No recent resolutions.</td></tr>
                                     )}
                                 </tbody>
                             </table>
                         </div>
                    </div>
                </section>
            )}

            {/* ═══════════════ B. ROSTER / PEOPLE ═══════════════ */}
            {admin?.roster && (
                <section>
                    <SectionHeading icon={Building2} title="Team" testId="admin-roster-heading" />
                    <div className="grid grid-cols-2 md:grid-cols-6 gap-3 mb-5">
                        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 text-center">
                            <div className="text-2xl font-extrabold text-emerald-600">{admin.roster.active_agents}</div>
                            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-1">Active Agents</div>
                        </div>
                        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 text-center">
                            <div className="text-2xl font-extrabold text-slate-400">{admin.roster.inactive_agents}</div>
                            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-1">Inactive</div>
                        </div>
                        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 text-center">
                            <div className="text-2xl font-extrabold text-indigo-600">{admin.roster.recruiters}</div>
                            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-1">Recruiters</div>
                        </div>
                        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 text-center">
                            <div className="text-2xl font-extrabold text-blue-600">{admin.roster.managers}</div>
                            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-1">Managers</div>
                        </div>
                        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 text-center">
                            <div className="text-2xl font-extrabold text-slate-600">{admin.roster.ops_users}</div>
                            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-1">Ops / Admin</div>
                        </div>
                        <div className="bg-white rounded-xl border border-brand-blue/30 shadow-sm p-4 text-center bg-gradient-to-br from-white to-blue-50/30">
                            <div className="text-2xl font-extrabold text-brand-navy">+{admin.roster.new_agents_mtd}</div>
                            <div className="text-xs font-bold text-brand-blue uppercase tracking-wider mt-1">New This Month</div>
                        </div>
                    </div>
                     <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                         <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left align-middle text-slate-600">
                                <thead className="text-xs text-slate-500 uppercase text-left bg-slate-50 border-b border-slate-200">
                                    <tr>
                                        <th className="px-6 py-3 font-semibold">Agent Name</th>
                                        <th className="px-6 py-3 font-semibold">Role</th>
                                        <th className="px-6 py-3 font-semibold">Status</th>
                                        <th className="px-6 py-3 font-semibold">Manager</th>
                                        <th className="px-6 py-3 font-semibold text-right">Created</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {admin.roster.users_list.map(u => (
                                        <tr key={u.id} className="hover:bg-slate-50 transition-colors">
                                            <td className="px-6 py-4 font-semibold text-slate-900">{u.name}</td>
                                            <td className="px-6 py-4 font-mono text-xs">{u.role}</td>
                                            <td className="px-6 py-4">
                                                <Badge variant={u.status === 'ACTIVE' ? 'active' : 'issue'}>{u.status}</Badge>
                                            </td>
                                            <td className="px-6 py-4 text-slate-500">{u.manager_name}</td>
                                            <td className="px-6 py-4 text-right font-mono text-xs text-slate-400">{new Date(u.created_at).toLocaleDateString()}</td>
                                        </tr>
                                    ))}
                                    {admin.roster.users_list.length === 0 && (
                                        <tr>
                                            <td colSpan={5} className="px-6 py-12 text-center text-slate-500 font-medium">No agents in roster.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                         </div>
                     </div>
                </section>
            )}

            {/* ═══════════════ C. RECRUITING FUNNEL ═══════════════ */}
            {admin?.recruiting && (
                <section>
                     <SectionHeading icon={UserPlus} title="Recruiting Intelligence" testId="admin-recruiting-heading" />
                     <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
                         <div className="grid grid-cols-2 md:grid-cols-6 gap-4 text-center divide-x divide-slate-100 mb-6">
                             <div>
                                 <div className="text-2xl font-extrabold text-slate-800">{admin.recruiting.total_applicants.toLocaleString()}</div>
                                 <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-1">Total Applicants</div>
                             </div>
                             <div>
                                 <div className="text-2xl font-extrabold text-blue-600">{admin.recruiting.total_contacted_plus_beyond.toLocaleString()}</div>
                                 <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-1">Contacted</div>
                             </div>
                             <div>
                                 <div className="text-2xl font-extrabold text-purple-600">{admin.recruiting.qualified.toLocaleString()}</div>
                                 <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-1">Qualified</div>
                             </div>
                             <div>
                                 <div className="text-2xl font-extrabold text-pink-600">{admin.recruiting.hired.toLocaleString()}</div>
                                 <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-1">Hired</div>
                             </div>
                             <div>
                                 <div className="text-2xl font-extrabold text-amber-600">{admin.recruiting.awaiting_licensing.toLocaleString()}</div>
                                 <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-1">Awaiting Licensing</div>
                             </div>
                             <div>
                                 <div className="text-2xl font-extrabold text-emerald-600">{(admin.recruiting.contracted + admin.recruiting.active).toLocaleString()}</div>
                                 <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-1">Contracted</div>
                             </div>
                         </div>

                         <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 grid grid-cols-2 md:grid-cols-5 gap-4 text-center">
                             <div>
                                 <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Contact Rate</span>
                                 <span className="block text-xl font-bold text-slate-900 mt-1">
                                     {admin.recruiting.total_applicants > 0 ? ((admin.recruiting.total_contacted_plus_beyond / admin.recruiting.total_applicants) * 100).toFixed(1) : 0}%
                                 </span>
                             </div>
                             <div>
                                 <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Qualification Rate</span>
                                 <span className="block text-xl font-bold text-slate-900 mt-1">
                                     {admin.recruiting.total_contacted_plus_beyond > 0 ? ((admin.recruiting.qualified / admin.recruiting.total_contacted_plus_beyond) * 100).toFixed(1) : 0}%
                                 </span>
                             </div>
                             <div>
                                 <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Hire Rate</span>
                                 <span className="block text-xl font-bold text-indigo-600 mt-1">
                                     {admin.recruiting.qualified > 0 ? ((admin.recruiting.hired / admin.recruiting.qualified) * 100).toFixed(1) : 0}%
                                 </span>
                             </div>
                             <div>
                                 <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Applicant → Contracted</span>
                                 <span className="block text-xl font-bold text-emerald-600 mt-1">
                                     {admin.recruiting.total_applicants > 0 ? (((admin.recruiting.contracted + admin.recruiting.active) / admin.recruiting.total_applicants) * 100).toFixed(1) : 0}%
                                 </span>
                             </div>
                             <div>
                                 <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Qualified → Contracted</span>
                                 <span className="block text-xl font-bold text-emerald-600 mt-1">
                                     {admin.recruiting.qualified > 0 ? (((admin.recruiting.contracted + admin.recruiting.active) / admin.recruiting.qualified) * 100).toFixed(1) : 0}%
                                 </span>
                             </div>
                         </div>
                     </div>
                </section>
            )}

            {/* ═══════════════ D. OPERATIONS / EXCEPTIONS ═══════════════ */}
            <section>
                <SectionHeading icon={AlertCircle} title="Operations & Operational Exceptions" testId="admin-action-required-heading" />
                
                <h4 className="text-sm font-bold text-brand-navy uppercase tracking-widest mb-3 mt-2">Active Escalations</h4>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
                    <ActionCard 
                        title="Unassigned Candidates"
                        count={exc.unassignedCandidates}
                        href="/recruiting"
                        urgency={exc.unassignedCandidates > 5 ? 'high' : exc.unassignedCandidates > 0 ? 'medium' : 'low'}
                    />
                    <ActionCard 
                        title="Untouched NEW (>48h)"
                        count={exc.untouchedNew}
                        href="/recruiting"
                        urgency={exc.untouchedNew > 3 ? 'high' : exc.untouchedNew > 0 ? 'medium' : 'low'}
                    />
                    <ActionCard 
                        title="Stale Qualified (>7d)"
                        count={exc.staleQualified}
                        href="/recruiting"
                        urgency={exc.staleQualified > 5 ? 'high' : exc.staleQualified > 0 ? 'medium' : 'low'}
                    />
                    <ActionCard 
                        title="Dormant Licensing (>14d)"
                        count={exc.staleLicensing}
                        href="/recruiting"
                        urgency={exc.staleLicensing > 5 ? 'medium' : 'low'}
                    />
                </div>

                <h4 className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-3 mt-4">System Escalation Queues</h4>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 border-t border-slate-100 pt-4">
                    <ActionCard 
                        title="Unreconciled Imports"
                        count={data.queue_summary.reconciliation_imports}
                        href="/carrier-imports?status=RECONCILIATION_REQUIRED"
                        urgency={data.queue_summary.reconciliation_imports > 0 ? 'high' : 'low'}
                    />
                    <ActionCard 
                        title="Underwriting Stalled"
                        count={data.queue_summary.underwriting_referrals}
                        href="/policies?queue=underwriting"
                        urgency={data.queue_summary.underwriting_referrals > 10 ? 'medium' : 'low'}
                    />
                    <ActionCard 
                        title="Needs Comp Review"
                        count={data.queue_summary.needs_review_commissions || 0}
                        href="/admin/compensation?queue=NEEDS_REVIEW"
                        urgency={(data.queue_summary.needs_review_commissions || 0) > 0 ? 'high' : 'low'}
                    />
                    <ActionCard 
                        title="Post-Dated Action"
                        count={data.queue_summary.post_dated_applications}
                        href="/policies?queue=post_dated"
                        urgency={data.queue_summary.post_dated_applications > 20 ? 'medium' : 'low'}
                    />
                    <ActionCard 
                        title="Disabled User Orphans"
                        count={exc.disabledOwners}
                        href="/admin/users"
                        urgency={exc.disabledOwners > 0 ? 'high' : 'low'}
                    />
                </div>
            </section>

            {/* ═══════════════ E. COMPETITION / RECOGNITION ═══════════════ */}
            <section>
                <SectionHeading icon={Trophy} title="Competition & Recognition" testId="admin-competition-heading" />
                <LiveWinTicker />
                <div className="mt-4">
                    <AgencyRecordsPanel />
                </div>
                {data.premium_by_agent && data.premium_by_agent.length > 0 && (
                    <div className="mt-4">
                        <h4 className="text-sm font-bold text-brand-navy uppercase tracking-widest mb-3 flex items-center gap-2"><Target className="w-4 h-4 text-emerald-500" /> Top Producer This Week</h4>
                        <div className="max-w-md">
                            <TopProducerCard agent={data.premium_by_agent[0]} title="Agency Champion" />
                        </div>
                    </div>
                )}
            </section>

            {/* ═══════════════ F. PHASE 23 - PERFORMANCE INTELLIGENCE ═══════════════ */}
            <section>
                <SectionHeading icon={Target} title="Performance Intelligence" testId="admin-performance-heading" />
                <AgentPerformanceTable />
                <LeadSourceTable />
                <RecruiterPerformanceTable />
            </section>
        </div>
    );
}
