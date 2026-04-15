'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { EntityHeader } from '@/components/ui/entity-header';
import { DataTable, ColumnDef } from '@/components/ui/data-table';
import { FilterBar } from '@/components/ui/filter-bar';
import { Download, Info, Target, Activity } from 'lucide-react';
import { ErrorState } from '@/components/ui/error-state';
import { SidePanel } from '@/components/ui/side-panel';
import { hasCapability, useUser } from '@/hooks/use-user';

function exportToCsv(data: any[], filename: string) {
    if (!data || data.length === 0) return;
    const headers = [
        'Campaign', 'Previous Carrier', 'Leads Count', 'Contact %', 'Appt %', 
        'Quotes', 'Placed Policies', 'Written Premium', 'Placed Premium', 
        'Agent Commission', 'Net Margin'
    ];
    
    const rows = data.map(r => [
        `"${(r.campaign || 'Organic').replace(/"/g, '""')}"`,
        `"${(r.previous_carrier || 'New / Unknown').replace(/"/g, '""')}"`,
        r.leads_count,
        r.leads_count > 0 ? Math.round((r.contact_count / r.leads_count) * 100) : 0,
        r.leads_count > 0 ? Math.round((r.appointment_count / r.leads_count) * 100) : 0,
        r.quotes_count || 0,
        r.policies_placed || 0,
        r.written_premium || 0,
        r.placed_premium || 0,
        r.est_agent_commission || 0,
        r.est_net_margin || 0
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

export default function AttributionReportingPage() {
    const { data: user, isLoading: isUserLoading } = useUser();
    const isOps = hasCapability(user, ['OPS', 'ADMIN']);
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();

    // Default filters from URL or fallback
    const periodFilter = searchParams.get('period') || 'ALL_TIME';
    const dateBasis = searchParams.get('dateBasis') || 'LEAD_CREATED';
    const campaignFilter = searchParams.get('campaign') || '';
    const previousCarrierFilter = searchParams.get('previousCarrier') || '';

    // Update URL helper
    const updateUrl = (updates: Record<string, string>) => {
        const current = new URLSearchParams(Array.from(searchParams.entries()));
        Object.entries(updates).forEach(([k, v]) => {
            if (v) current.set(k, v);
            else current.delete(k);
        });
        router.push(`${pathname}?${current.toString()}`);
    };

    const queryFilters = {
        period: periodFilter,
        dateBasis,
        ...(campaignFilter ? { campaign: campaignFilter } : {}),
        ...(previousCarrierFilter ? { previousCarrier: previousCarrierFilter } : {})
    };

    const { data: response, isLoading, isError, error } = useQuery({
        queryKey: ['reporting', 'attribution', queryFilters],
        queryFn: () => {
            const params = new URLSearchParams(queryFilters as any);
            return apiClient<any>(`/api/admin/reporting/attribution?${params.toString()}`);
        },
        enabled: isOps
    });

    const reportData = response?.data || [];

    // Drilldown State
    const [drilldownTarget, setDrilldownTarget] = React.useState<{campaign: string, previousCarrier: string} | null>(null);

    const { data: drilldownResponse, isLoading: isDrilldownLoading } = useQuery({
        queryKey: ['reporting', 'attribution', 'drilldown', queryFilters, drilldownTarget],
        queryFn: () => {
            if (!drilldownTarget) return null;
            const params = new URLSearchParams({
                ...queryFilters,
                campaign: drilldownTarget.campaign,
                previousCarrier: drilldownTarget.previousCarrier
            } as any);
            return apiClient<any>(`/api/admin/reporting/attribution/drilldown?${params.toString()}`);
        },
        enabled: isOps && !!drilldownTarget
    });

    if (isUserLoading) return null;

    if (!isOps) {
        return (
            <div className="flex flex-col items-center justify-center py-24 px-6 text-center">
                <div className="h-16 w-16 bg-slate-100 rounded-full flex items-center justify-center mb-6 shadow-sm border border-slate-200">
                    <Target className="w-8 h-8 text-slate-400" />
                </div>
                <h1 className="text-2xl font-bold text-slate-900 tracking-tight mb-2">Restricted Access</h1>
                <p className="text-slate-500 max-w-md mx-auto text-base">This reporting module controls deep-funnel marketing attribution metrics and is restricted to operations staff natively.</p>
            </div>
        );
    }

    if (isError) return <ErrorState message={error.message} />;

    const columns: ColumnDef<any>[] = [
        { 
            header: 'Campaign', 
            cell: (r) => (
                <button 
                    onClick={() => setDrilldownTarget({ campaign: r.campaign, previousCarrier: r.previous_carrier })}
                    className="text-brand-navy font-bold text-xs truncate max-w-[150px] inline-block hover:underline text-left cursor-pointer transition-colors hover:text-brand-accent"
                >
                    {r.campaign}
                </button>
            ) 
        },
        { 
            header: () => <div className="flex items-center gap-1 group relative cursor-help">Prior Carrier <Info className="w-3 h-3 text-slate-400" title="Previous Carrier is based on the first application submitted by the client."/></div>, 
            cell: (r) => <span className="text-slate-600 font-semibold text-xs border-r border-slate-200 pr-3">{r.previous_carrier}</span> 
        },
        { header: 'Leads', cell: (r) => <span className="font-mono text-slate-700">{r.leads_count}</span> },
        { 
            header: () => <div className="flex items-center gap-1 group relative cursor-help">Cont % <Info className="w-3 h-3 text-slate-400" title="Leads with a contact outcome / disposition."/></div>, 
            cell: (r) => <span className="font-mono text-slate-600">{r.leads_count > 0 ? Math.round((r.contact_count / r.leads_count) * 100) : 0}%</span> 
        },
        { 
            header: () => <div className="flex items-center gap-1 group relative cursor-help">Appt % <Info className="w-3 h-3 text-slate-400" title="Leads that reached quoted or closed status."/></div>, 
            cell: (r) => <span className="font-mono text-slate-600 border-r border-slate-200 pr-3">{r.leads_count > 0 ? Math.round((r.appointment_count / r.leads_count) * 100) : 0}%</span> 
        },
        { header: 'Quotes', cell: (r) => <span className="font-mono text-slate-700">{r.quotes_count}</span> },
        { header: 'Placed', cell: (r) => <span className="font-mono text-slate-800 font-bold border-r border-slate-200 pr-3">{r.policies_placed}</span> },
        { header: 'Wr Prem', cell: (r) => <span className="font-mono text-slate-500">${Number(r.written_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span> },
        { 
            header: () => <div className="flex items-center gap-1 border-r border-slate-200 pr-3 group relative cursor-help">Pl Prem <Info className="w-3 h-3 text-slate-400" title="Premium exclusively from IN_FORCE policies."/></div>, 
            cell: (r) => <span className="font-mono text-emerald-700 font-bold border-r border-slate-200 pr-3">${Number(r.placed_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span> 
        },
        { 
            header: () => <div className="flex items-center gap-1 group relative cursor-help">Est Agent Comm <Info className="w-3 h-3 text-slate-400" title="Estimated commission payouts for standard agents."/></div>, 
            cell: (r) => <span className="font-mono text-slate-500">${Number(r.est_agent_commission || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span> 
        },
        { 
            header: () => <div className="flex items-center gap-1 group relative cursor-help">Est Net Mgn <Info className="w-3 h-3 text-slate-400" title="Agency gross minus agent payout. Agency profit margin."/></div>, 
            cell: (r) => <span className="font-mono text-brand-navy font-bold bg-brand-slate/10 px-2 py-0.5 rounded">${Number(r.est_net_margin || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span> 
        }
    ];

    const globalLeads = reportData.reduce((acc: number, r: any) => acc + Number(r.leads_count), 0);
    const globalPlacedPremium = reportData.reduce((acc: number, r: any) => acc + Number(r.placed_premium), 0);
    const globalNetMargin = reportData.reduce((acc: number, r: any) => acc + Number(r.est_net_margin), 0);
    const globalContacts = reportData.reduce((acc: number, r: any) => acc + Number(r.contact_count), 0);
    const globalAppointments = reportData.reduce((acc: number, r: any) => acc + Number(r.appointment_count), 0);
    const globalSold = reportData.reduce((acc: number, r: any) => acc + Number(r.policies_sold), 0);
    const globalWritten = reportData.reduce((acc: number, r: any) => acc + Number(r.written_premium), 0);
    
    // Sticky Summary Box
    const SummaryBar = () => (
        <div className="sticky top-0 z-40 bg-white/90 backdrop-blur-sm border-b border-slate-200 py-3 mb-6 shadow-sm flex flex-wrap items-center justify-between gap-4 px-4 sm:px-6 rounded-md">
            <div className="flex items-center gap-6 overflow-x-auto custom-scrollbar whitespace-nowrap">
                <div><p className="text-[10px] uppercase font-bold text-slate-400">Leads</p><p className="font-mono font-bold text-slate-800">{globalLeads.toLocaleString()}</p></div>
                <div><p className="text-[10px] uppercase font-bold text-slate-400">Contact %</p><p className="font-mono font-bold text-slate-800">{globalLeads > 0 ? Math.round((globalContacts/globalLeads)*100):0}%</p></div>
                <div><p className="text-[10px] uppercase font-bold text-slate-400">Appt %</p><p className="font-mono font-bold text-slate-800">{globalLeads > 0 ? Math.round((globalAppointments/globalLeads)*100):0}%</p></div>
                <div><p className="text-[10px] uppercase font-bold text-slate-400">Pol Sold</p><p className="font-mono font-bold text-slate-800">{globalSold.toLocaleString()}</p></div>
                <div><p className="text-[10px] uppercase font-bold text-slate-400">Wr Prem</p><p className="font-mono font-bold text-slate-800">${globalWritten.toLocaleString()}</p></div>
                <div><p className="text-[10px] uppercase font-bold text-slate-400">Pl Prem</p><p className="font-mono font-bold text-emerald-600">${globalPlacedPremium.toLocaleString()}</p></div>
                <div><p className="text-[10px] uppercase font-bold text-brand-navy/60">Net Margin</p><p className="font-mono font-bold text-brand-navy">${globalNetMargin.toLocaleString()}</p></div>
            </div>
            
            <button 
                onClick={() => exportToCsv(reportData, `Attribution_Export_${new Date().toISOString().slice(0,10)}.csv`)}
                className="flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded transition-colors flex-shrink-0"
            >
                <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
        </div>
    );

    const dateLabels: Record<string, string> = {
        'LEAD_CREATED': 'Anchors all metrics strictly to the date the Lead was acquired.',
        'APPLICATION_SUBMITTED': 'Anchors metrics to the date the Application was submitted.',
        'POLICY_WRITTEN': 'Anchors metrics to the date the Policy was written.',
        'COMMISSION_SETTLED': 'Anchors metrics to the date the Commission settled.'
    };

    return (
        <div className="w-full relative">
            <EntityHeader 
                title={'Ad Funnel Analytics'} 
                subtitle={'End-to-End Campaign and Carrier Performance'}
            />

            <div className="my-4 p-3 bg-brand-slate/10 border border-brand-slate/20 rounded-md flex items-center text-sm shadow-sm gap-2">
                <Target className="w-4 h-4 text-brand-navy flex-shrink-0" />
                <div>
                   <span className="font-bold text-brand-navy tracking-tight">Tracking Anchor: {dateBasis.replace('_', ' ')}</span>
                   <span className="text-slate-600 ml-2">&mdash; {dateLabels[dateBasis] || ''}</span>
                </div>
            </div>
            
            <FilterBar 
                searchPlaceholder="Search campaigns..."
                searchValue={campaignFilter}
                onSearchChange={(v) => updateUrl({ campaign: v })}
                filters={[
                    {
                        label: 'Date Basis',
                        value: dateBasis,
                        onChange: (v) => updateUrl({ dateBasis: v }),
                        options: [
                            { label: 'Lead Ingest Date', value: 'LEAD_CREATED' },
                            { label: 'App Submission Date', value: 'APPLICATION_SUBMITTED' },
                            { label: 'Policy Written Date', value: 'POLICY_WRITTEN' },
                            { label: 'Settlement Date', value: 'COMMISSION_SETTLED' }
                        ]
                    },
                    {
                        label: 'Period',
                        value: periodFilter,
                        onChange: (v) => updateUrl({ period: v }),
                        options: [
                            { label: 'Today', value: 'DAY' },
                            { label: 'This Week', value: 'WEEK' },
                            { label: 'This Month', value: 'MONTH' },
                            { label: 'This Year', value: 'YEAR' },
                            { label: 'All Time', value: 'ALL_TIME' }
                        ]
                    }
                ]}
                actions={
                    <div className="flex items-center gap-3">
                        <input
                            type="text"
                            value={previousCarrierFilter}
                            onChange={(e) => updateUrl({ previousCarrier: e.target.value })}
                            placeholder="Prior Carrier..."
                            className="w-32 lg:w-40 px-3 py-1.5 bg-white border border-slate-200 hover:border-slate-300 rounded-md text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-brand-accent focus:border-brand-accent transition-colors"
                        />
                    </div>
                }
            />

            {!isLoading && !!reportData.length && <SummaryBar />}

            <DataTable 
                data={reportData}
                columns={columns}
                isLoading={isLoading}
                emptyTitle="No Attribution Data Found"
                emptyDesc="No cohorts matching these filters. Widen the date range or verify filter selections."
            />

            <SidePanel 
                isOpen={!!drilldownTarget} 
                onClose={() => setDrilldownTarget(null)} 
                title={`Drilldown: ${drilldownTarget?.campaign || 'Unknown'}`}
            >
                <div className="bg-slate-50 border border-slate-200 rounded-md p-3 mb-6">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Bounded Filter</p>
                    <p className="text-sm font-semibold text-slate-800">Prior Carrier: {drilldownTarget?.previousCarrier || 'Any'}</p>
                </div>

                {isDrilldownLoading && <div className="text-sm text-slate-400 flex items-center justify-center py-12 gap-2"><Activity className="animate-spin w-4 h-4"/> Fetching cohort records...</div>}
                
                {!isDrilldownLoading && drilldownResponse?.data && (
                    <div className="space-y-3">
                        {drilldownResponse.data.map((lead: any) => (
                            <div key={lead.lead_id} className="p-4 bg-white border border-slate-200 rounded-md shadow-sm transition-shadow hover:shadow-md">
                                <div className="flex items-center justify-between mb-1">
                                    <div className="font-bold text-slate-800 text-sm">{lead.first_name || 'Unknown'} {lead.last_name || ''}</div>
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">{lead.lead_status}</span>
                                </div>
                                <div className="text-xs text-slate-400 font-mono mb-3">Acquired: {new Date(lead.created_at).toLocaleDateString()}</div>
                                <div className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-3">
                                    <div><p className="text-[10px] uppercase font-bold text-slate-400 mb-0.5">Pol Sold</p><p className="text-xs font-semibold text-slate-700">{lead.policies_sold || 0}</p></div>
                                    <div className="col-span-2"><p className="text-[10px] uppercase font-bold text-slate-400 mb-0.5">Wr Prem</p><p className="text-xs font-semibold text-slate-700">${Number(lead.written_premium || 0).toLocaleString()}</p></div>
                                </div>
                            </div>
                        ))}
                        {drilldownResponse.data.length === 0 && (
                            <div className="text-center py-12">
                                <p className="text-sm text-slate-500 italic">No direct lead references found.</p>
                            </div>
                        )}
                    </div>
                )}
            </SidePanel>
        </div>
    );
}
