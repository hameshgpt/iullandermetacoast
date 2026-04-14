'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { EntityHeader } from '@/components/ui/entity-header';
import { DataTable, ColumnDef } from '@/components/ui/data-table';
import { FilterBar } from '@/components/ui/filter-bar';
import { Activity, DollarSign, Target } from 'lucide-react';
import { ErrorState } from '@/components/ui/error-state';
import { hasCapability, useUser } from '@/hooks/use-user';
import { Badge } from '@/components/ui/badge';

export default function AttributionReportingPage() {
    const { data: user, isLoading: isUserLoading } = useUser();
    const isOps = hasCapability(user, ['OPS', 'ADMIN']);
    
    const [periodFilter, setPeriodFilter] = React.useState('ALL_TIME');
    const [dateBasis, setDateBasis] = React.useState('LEAD_CREATED');
    const [campaignFilter, setCampaignFilter] = React.useState('');
    const [previousCarrierFilter, setPreviousCarrierFilter] = React.useState('');

    const searchParams = useSearchParams();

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
        enabled: isOps // strict bounding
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

    const reportData = response?.data || [];

    const columns: ColumnDef<any>[] = [
        { header: 'Campaign', cell: (r) => <span className="text-brand-navy font-bold text-xs truncate max-w-[150px] inline-block">{r.campaign}</span> },
        { header: 'Prior Carrier / Segment', cell: (r) => <span className="text-slate-600 font-semibold text-xs border-r border-slate-200 pr-3">{r.previous_carrier}</span> },
        { header: 'Leads', cell: (r) => <span className="font-mono text-slate-700">{r.leads_count}</span> },
        { header: 'Cont %', cell: (r) => <span className="font-mono text-slate-600">{r.leads_count > 0 ? Math.round((r.contact_count / r.leads_count) * 100) : 0}%</span> },
        { header: 'Appt %', cell: (r) => <span className="font-mono text-slate-600 border-r border-slate-200 pr-3">{r.leads_count > 0 ? Math.round((r.appointment_count / r.leads_count) * 100) : 0}%</span> },
        { header: 'Quotes', cell: (r) => <span className="font-mono text-slate-700">{r.quotes_count}</span> },
        { header: 'Placed', cell: (r) => <span className="font-mono text-slate-800 font-bold border-r border-slate-200 pr-3">{r.policies_placed}</span> },
        { header: 'Wr Prem', cell: (r) => <span className="font-mono text-slate-500">${Number(r.written_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span> },
        { header: 'Pl Prem', cell: (r) => <span className="font-mono text-emerald-700 font-bold border-r border-slate-200 pr-3">${Number(r.placed_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span> },
        { header: 'Agt Comm', cell: (r) => <span className="font-mono text-slate-500">${Number(r.est_agent_commission || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span> },
        { header: 'Net Mgn', cell: (r) => <span className="font-mono text-brand-navy font-bold bg-brand-slate/10 px-2 py-0.5 rounded">${Number(r.est_net_margin || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span> }
    ];

    const globalLeads = reportData.reduce((acc: number, r: any) => acc + Number(r.leads_count), 0);
    const globalPlacedPremium = reportData.reduce((acc: number, r: any) => acc + Number(r.placed_premium), 0);
    const globalNetMargin = reportData.reduce((acc: number, r: any) => acc + Number(r.est_net_margin), 0);

    return (
        <div className="w-full">
            <EntityHeader 
                title={'Ad Funnel Analytics'} 
                subtitle={'End-to-End Campaign and Carrier Performance'}
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8 mt-6">
                <div className="bg-slate-50/50 rounded flex flex-col justify-center px-6 py-8 border border-slate-200 shadow-sm relative overflow-hidden group">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2 z-10 flex items-center gap-1.5"><Activity className="w-3.5 h-3.5"/> Total Leads Analyzed</p>
                    <p className="text-4xl font-extrabold tracking-tighter text-slate-800 z-10">{globalLeads.toLocaleString()}</p>
                </div>
                <div className="bg-emerald-50/50 rounded flex flex-col justify-center px-6 py-8 border border-emerald-100 shadow-sm relative overflow-hidden group">
                    <p className="text-xs font-bold text-emerald-600 uppercase tracking-widest mb-2 z-10 flex items-center gap-1.5"><DollarSign className="w-3.5 h-3.5"/> Total Placed Premium</p>
                    <p className="text-4xl font-extrabold tracking-tighter text-emerald-700 z-10">${globalPlacedPremium.toLocaleString()}</p>
                </div>
                <div className="bg-brand-navy/5 rounded flex flex-col justify-center px-6 py-8 border border-brand-navy/10 shadow-sm relative overflow-hidden group">
                    <p className="text-xs font-bold text-brand-navy uppercase tracking-widest mb-2 z-10 flex items-center gap-1.5"><Target className="w-3.5 h-3.5"/> Total Net Margin</p>
                    <p className="text-4xl font-extrabold tracking-tighter text-brand-navy z-10">${globalNetMargin.toLocaleString()}</p>
                </div>
            </div>

            <FilterBar 
                searchPlaceholder="Search campaigns..."
                searchValue={campaignFilter}
                onSearchChange={setCampaignFilter}
                filters={[
                    {
                        label: 'Date Basis',
                        value: dateBasis,
                        onChange: setDateBasis,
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
                        onChange: setPeriodFilter,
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
                            onChange={(e) => setPreviousCarrierFilter(e.target.value)}
                            placeholder="Prior Carrier..."
                            className="w-32 lg:w-40 px-3 py-1.5 bg-white border border-slate-200 hover:border-slate-300 rounded-md text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-brand-accent focus:border-brand-accent transition-colors"
                        />
                    </div>
                }
            />

            <DataTable 
                data={reportData}
                columns={columns}
                isLoading={isLoading}
                emptyTitle="No Data"
                emptyDesc="No cohorts matching these filters."
            />
        </div>
    );
}
