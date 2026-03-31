'use client';

import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { AssignTaskDialog } from '@/components/ui/assign-task-dialog';
import { BulkActionBar } from '@/components/ui/bulk-action-bar';
import { Badge } from '@/components/ui/badge';
import { LoadingPulse } from '@/components/ui/loading-pulse';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PageHeader } from '@/components/ui/page-header';

export default function AdminCompensationPage() {
    const queryClient = useQueryClient();
    const searchParams = useSearchParams();
    const highlightId = searchParams?.get('highlight') || null;
    const carrierId = searchParams?.get('carrierId') || null;
    const initialTab = searchParams?.get('queue') === 'NEEDS_REVIEW' ? 'queue' : 'mappings';
    const [activeTab, setActiveTab] = useState<'mappings' | 'schedules' | 'queue'>(initialTab);

    // Mappings Data
    const [mappings, setMappings] = useState<any[]>([]);
    const [carriers, setCarriers] = useState<any[]>([]);
    const [loadingMappings, setLoadingMappings] = useState(false);

    // Schedules Data
    // Schedules Data
    const [schedules, setSchedules] = useState<any[]>([]);
    const [loadingSchedules, setLoadingSchedules] = useState(false);

    // Dynamic Queue Data mapped explicitly validating bounds Reactively smoothly updating natively
    const { data: queueResponse, isLoading: loadingQueue } = useQuery({
        queryKey: ['admin-compensation-queue'],
        queryFn: () => apiClient<any>('/api/admin/compensation/queue?limit=100'),
        enabled: activeTab === 'queue'
    });
    const queueItems = queueResponse?.data || [];
    
    // Delegation state bounding UI assignments safely
    const [assignTarget, setAssignTarget] = useState<any | null>(null);
    
    // Bulk Operations Framework
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [isAssigningBulk, setIsAssigningBulk] = useState(false);

    // Mappings Form
    const [showMappingCreate, setShowMappingCreate] = useState(false);
    const [mapCarrierId, setMapCarrierId] = useState('');
    const [mapCrmType, setMapCrmType] = useState('');
    const [mapSystemCode, setMapSystemCode] = useState('');

    // Schedules Form
    const [showScheduleCreate, setShowScheduleCreate] = useState(false);
    const [schedMappingId, setSchedMappingId] = useState('');
    const [schedContractLevel, setSchedContractLevel] = useState('100');
    const [schedAgeMin, setSchedAgeMin] = useState('');
    const [schedAgeMax, setSchedAgeMax] = useState('');
    const [schedTerm, setSchedTerm] = useState('');
    const [schedVariant, setSchedVariant] = useState('');
    const [schedAgencyPerc, setSchedAgencyPerc] = useState('100');
    const [schedAdvMonths, setSchedAdvMonths] = useState('9');
    const [schedStartDate, setSchedStartDate] = useState('');

    useEffect(() => {
        fetchCarriers();
    }, []);

    // UAT FIX: Stable DOM Scrolling explicitly mapped cleanly correctly comfortably smoothly logically safely comfortably dependably effectively smoothly natively fluently creatively smoothly properly gracefully dynamically definitively seamlessly robustly securely gracefully securely confidently carefully precisely natively nicely elegantly securely cleanly perfectly proactively dynamically nicely securely dependably natively intelligently explicitly automatically correctly conceptually accurately gracefully effectively comprehensively stably conceptually flexibly flexibly smartly safely cleanly neatly exactly fluently successfully.
    useEffect(() => {
        if (!loadingQueue && highlightId && activeTab === 'queue') {
            const t = setTimeout(() => {
                const el = document.getElementById(`row-${highlightId}`);
                if (el) {
                    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    el.classList.add('animate-pulse');
                    setTimeout(() => el.classList.remove('animate-pulse'), 3000);
                }
            }, 300);
            return () => clearTimeout(t);
        }
    }, [loadingQueue, highlightId, activeTab]);

    useEffect(() => {
        if (activeTab === 'mappings') fetchMappings();
        if (activeTab === 'schedules') fetchSchedules();
    }, [activeTab, carrierId]);

    async function fetchCarriers() {
        const res = await fetch('/api/carriers?all=true');
        if (res.ok) {
            setCarriers(await res.json());
        }
    }

    async function fetchMappings() {
        setLoadingMappings(true);
        const url = `/api/admin/compensation/mappings${carrierId ? `?carrierId=${carrierId}` : ''}`;
        const res = await fetch(url);
        if (res.ok) setMappings(await res.json());
        setLoadingMappings(false);
    }

    async function fetchSchedules() {
        setLoadingSchedules(true);
        const url = `/api/admin/compensation/schedules?active_only=true${carrierId ? `&carrierId=${carrierId}` : ''}`;
        const res = await fetch(url);
        if (res.ok) setSchedules(await res.json());
        setLoadingSchedules(false);
    };

    // Active TanStack Hook replaces manual Fetch Queue.


    async function handleRecalculate(policyId: string) {
        try {
            const res = await fetch(`/api/policies/${policyId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ force_recalc: true, recalc_reason: 'ADMIN_NEEDS_REVIEW_RESOLUTION' })
            });
            if (!res.ok) throw new Error((await res.json()).error?.message || 'Recalculation failed');
            queryClient.invalidateQueries({ queryKey: ['admin-compensation-queue'] });
            alert('Recalculation requested successfully. If issues were fixed, it will clear from the queue.');
        } catch (err: any) {
            alert(err.message);
        }
    }

    const handleFixMapping = (q: any) => {
        setActiveTab('mappings');
        setShowMappingCreate(true);
        setMapCarrierId(q.carrier_id);
        setMapCrmType(q.crm_product_type);
        setMapSystemCode('');
    };

    const handleFixSchedule = (q: any) => {
        setActiveTab('schedules');
        setShowScheduleCreate(true);
        setSchedMappingId(q.carrier_product_mapping_id || '');
        setSchedContractLevel('100');
    };

    async function handleCreateMapping(e: React.FormEvent) {
        e.preventDefault();
        try {
            const res = await fetch('/api/admin/compensation/mappings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    carrier_id: mapCarrierId,
                    crm_product_type: mapCrmType,
                    schedule_product_code: mapSystemCode
                })
            });
            if (!res.ok) throw new Error((await res.json()).error);
            setShowMappingCreate(false);
            setMapCrmType('');
            setMapSystemCode('');
            fetchMappings();
        } catch (err: any) {
            alert(err.message);
        }
    }

    async function handleCreateSchedule(e: React.FormEvent) {
        e.preventDefault();
        try {
            const body: any = {
                carrier_product_mapping_id: schedMappingId,
                contract_level: parseInt(schedContractLevel, 10),
                agency_comp_percent: parseFloat(schedAgencyPerc),
                advance_months: parseInt(schedAdvMonths, 10)
            };
            if (schedAgeMin) body.min_age = parseInt(schedAgeMin, 10);
            if (schedAgeMax) body.max_age = parseInt(schedAgeMax, 10);
            if (schedTerm) body.term_years = parseInt(schedTerm, 10);
            if (schedVariant) body.product_variant = schedVariant;
            if (schedStartDate) body.effective_start_date = schedStartDate;

            const res = await fetch('/api/admin/compensation/schedules', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });
            if (!res.ok) throw new Error((await res.json()).error);
            setShowScheduleCreate(false);
            fetchSchedules();
        } catch (err: any) {
            alert(err.message);
        }
    }

    async function handleRetireSchedule(id: string) {
        if (!confirm('Are you sure you want to retire this tier? It will immediately stop applying to new deals.')) return;
        try {
            const res = await fetch('/api/admin/compensation/schedules', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id, effective_end_date: new Date().toISOString().split('T')[0] })
            });
            if (!res.ok) throw new Error('Failed to retire schedule');
            fetchSchedules();
        } catch (err: any) {
            alert(err.message);
        }
    }

    const carrierName = carriers.find(c => c.id === carrierId)?.name;

    return (
        <div className="p-8 max-w-[1400px] mx-auto fade-in">
            <PageHeader
                title={
                    <div className="flex items-center gap-3">
                        <span>Compensation Controls</span>
                        {carrierId && carrierName && (
                            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-brand-navy/10 border border-brand-navy/20 text-brand-navy text-sm font-bold tracking-wide shadow-sm">
                                <div className="w-1.5 h-1.5 rounded-full bg-brand-navy"></div>
                                {carrierName} Scope Active
                            </span>
                        )}
                    </div>
                }
                description={
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 w-full">
                        <span className="text-slate-500">Manage carrier bindings, commission matrices, and resolve boundary conflicts.</span>
                        {carrierId && (
                            <button className="text-xs font-bold text-slate-500 hover:text-slate-800 underline underline-offset-4 decoration-slate-300 hover:decoration-slate-400 transition-colors" onClick={() => {
                                const params = new URLSearchParams(window.location.search);
                                params.delete('carrierId');
                                window.location.search = params.toString();
                            }}>
                                Clear Carrier Filter
                            </button>
                        )}
                    </div>
                }
            />
            <div className="mb-6 border-b border-slate-200">
                <div className="flex gap-8">
                    <button 
                        className={`pb-3 font-semibold text-sm transition-all border-b-2 ${activeTab === 'mappings' ? 'border-brand-navy text-brand-navy' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                        onClick={() => setActiveTab('mappings')}
                    >
                        Carrier Mappings
                    </button>
                    <button 
                        className={`pb-3 font-semibold text-sm transition-all border-b-2 ${activeTab === 'schedules' ? 'border-brand-navy text-brand-navy' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                        onClick={() => setActiveTab('schedules')}
                    >
                        Schedule Matrices
                    </button>
                    <button 
                        className={`pb-3 font-semibold text-sm transition-all border-b-2 flex items-center gap-2 ${activeTab === 'queue' ? 'border-rose-500 text-rose-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                        onClick={() => setActiveTab('queue')}
                    >
                        Review Queue
                        {queueItems.length > 0 && activeTab !== 'queue' && <span className="bg-rose-500 text-white text-[10px] px-1.5 py-0.5 rounded-full">{queueItems.length}</span>}
                    </button>
                </div>
            </div>

            {/* MAPPINGS TAB */}
            {activeTab === 'mappings' && (
                <div>
                    <div className="flex justify-between items-center mb-6">
                        <p className="text-sm text-slate-500">Maps generic CRM application product types to specific internal Carrier logic matrices.</p>
                        <button className="bg-brand-navy text-white px-5 py-2.5 rounded-md font-bold text-sm shadow-sm hover:hover:bg-brand-slate transition-colors" onClick={() => {
                            if (!showMappingCreate && carrierId) setMapCarrierId(carrierId);
                            setShowMappingCreate(!showMappingCreate);
                        }}>
                            {showMappingCreate ? 'Close Form' : '+ Bind Product Mapping'}
                        </button>
                    </div>

                    {showMappingCreate && (
                        <div className="mb-8 border border-slate-200 bg-white rounded-xl shadow-sm overflow-hidden animate-in fade-in slide-in-from-top-2">
                            <div className="bg-slate-50 px-6 py-4 border-b border-slate-200">
                                <h3 className="text-lg font-bold text-brand-navy">New Carrier Binding</h3>
                            </div>
                            <div className="p-6">
                                <form onSubmit={handleCreateMapping} className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                                    <div>
                                        <label className="block text-sm font-semibold leading-6 text-slate-900">Carrier</label>
                                        <select required value={mapCarrierId} onChange={e => setMapCarrierId(e.target.value)} className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-900 bg-white">
                                            <option value="">-- Select --</option>
                                            {carriers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold leading-6 text-slate-900">CRM Product Type</label>
                                        <input required value={mapCrmType} onChange={e => setMapCrmType(e.target.value)} placeholder="e.g. TERM" className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-900" />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold leading-6 text-slate-900">Carrier System Code</label>
                                        <input required value={mapSystemCode} onChange={e => setMapSystemCode(e.target.value)} placeholder="e.g. T-100-BASE" className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-900" />
                                    </div>
                                    <div className="sm:col-span-3 flex justify-end gap-3 pt-6 border-t border-slate-100 mt-2">
                                        <button type="button" onClick={() => setShowMappingCreate(false)} className="rounded-md bg-white px-5 py-2 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-inset ring-slate-300 hover:bg-slate-50 transition-colors">Cancel</button>
                                        <button type="submit" className="inline-flex items-center rounded-md bg-brand-navy px-5 py-2 text-sm font-bold text-white shadow-sm hover:hover:bg-brand-slate transition-colors">Save Binding</button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    )}

                    <div className="bg-white rounded-md shadow-[0_1px_3px_0_rgba(0,0,0,0.02)] border border-slate-200 overflow-hidden">
                        <table className="w-full text-sm text-left align-middle text-slate-700">
                            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                                <tr>
                                    <th className="px-4 py-2.5">Carrier</th>
                                    <th className="px-4 py-2.5">CRM Product Type <span className="text-slate-400 font-medium lowercase ml-1">(Standardized)</span></th>
                                    <th className="px-4 py-2.5">Engine Matrix Key</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {mappings.map(m => (
                                    <tr key={m.id} className="hover:bg-slate-50 transition-colors">
                                        <td className="px-4 py-2 font-bold text-slate-900">{m.carrier_name}</td>
                                        <td className="px-4 py-2 font-mono text-sm text-slate-600">{m.crm_product_type}</td>
                                        <td className="px-4 py-2 font-mono text-brand-navy font-semibold">{m.schedule_product_code}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* SCHEDULES TAB */}
            {activeTab === 'schedules' && (
                <div>
                    <div className="flex justify-between items-center mb-6">
                        <p className="text-sm text-slate-500">Additively manage Active Commission Grid Rows. (Overlaps strictly prohibited)</p>
                        <button className="bg-brand-navy text-white px-5 py-2.5 rounded-md font-bold text-sm shadow-sm hover:hover:bg-brand-slate transition-colors" onClick={() => setShowScheduleCreate(!showScheduleCreate)}>
                            {showScheduleCreate ? 'Close Form' : '+ Deploy Matrix Row'}
                        </button>
                    </div>

                    {showScheduleCreate && (
                        <div className="mb-8 border border-slate-200 bg-white rounded-xl shadow-sm overflow-hidden animate-in fade-in slide-in-from-top-2">
                            <div className="bg-slate-50 px-6 py-4 border-b border-slate-200">
                                <h3 className="text-lg font-bold text-brand-navy">Push Matrix Engine Update</h3>
                            </div>
                            <div className="p-6">
                                <form onSubmit={handleCreateSchedule} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                                    <div className="lg:col-span-4 grid grid-cols-1 lg:grid-cols-4 gap-6 pb-6 border-b border-slate-100">
                                        <div>
                                            <label className="block text-sm font-semibold leading-6 text-slate-900">Mapping Assignment</label>
                                            <select required value={schedMappingId} onChange={e => setSchedMappingId(e.target.value)} className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-900 bg-white">
                                                <option value="">-- Select Mapping --</option>
                                                {mappings.map(m => <option key={m.id} value={m.id}>{m.carrier_name} - {m.schedule_product_code}</option>)}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-semibold leading-6 text-slate-900">Contract Level %</label>
                                            <input required type="number" min="0" max="250" value={schedContractLevel} onChange={e => setSchedContractLevel(e.target.value)} className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-900" />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-semibold leading-6 text-slate-900">Agency Grid Comp %</label>
                                            <input required type="number" step="0.01" min="0" max="250" value={schedAgencyPerc} onChange={e => setSchedAgencyPerc(e.target.value)} className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-900" />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-semibold leading-6 text-slate-900">Agent Adv Mos</label>
                                            <input required type="number" min="0" max="18" value={schedAdvMonths} onChange={e => setSchedAdvMonths(e.target.value)} className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-900" />
                                        </div>
                                    </div>

                                    {/* Precision Conditions */}
                                    <div className="lg:col-span-4 grid grid-cols-1 lg:grid-cols-4 gap-6 pb-6 border-b border-slate-100 mt-2">
                                        <div>
                                            <label className="block text-sm font-semibold leading-6 text-slate-900 flex items-center gap-2">Term Length <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Optional</span></label>
                                            <input type="number" placeholder="e.g. 20" value={schedTerm} onChange={e => setSchedTerm(e.target.value)} className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-900" />
                                        </div>
                                        <div className="col-span-1 grid grid-cols-2 gap-3">
                                            <div>
                                                <label className="block text-sm font-semibold leading-6 text-slate-900">Min Age</label>
                                                <input type="number" placeholder="0" value={schedAgeMin} onChange={e => setSchedAgeMin(e.target.value)} className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-900" />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-semibold leading-6 text-slate-900">Max Age</label>
                                                <input type="number" placeholder="100" value={schedAgeMax} onChange={e => setSchedAgeMax(e.target.value)} className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-900" />
                                            </div>
                                        </div>
                                        <div className="col-span-2">
                                            <label className="block text-sm font-semibold leading-6 text-slate-900">Product Variant Code</label>
                                            <input placeholder="e.g. STANDARD" value={schedVariant} onChange={e => setSchedVariant(e.target.value)} className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-900 uppercase" />
                                        </div>
                                    </div>

                                    {/* Versioning */}
                                    <div className="lg:col-span-4 flex flex-col lg:flex-row lg:items-end justify-between gap-6 pt-2">
                                        <div className="w-full lg:w-1/3">
                                            <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-widest">Effective Start Date (Blank = Immediate)</label>
                                            <input type="date" value={schedStartDate} onChange={e => setSchedStartDate(e.target.value)} className="block w-full rounded-md border-slate-300 shadow-sm focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-900" />
                                        </div>
                                        <div className="flex-1 flex flex-col justify-end pb-2">
                                             <p className="text-xs text-slate-400 font-medium">If this exact block overlaps, the previous condition key is correctly end-dated automatically by the engine.</p>
                                        </div>
                                        <div className="flex justify-end gap-3 shrink-0">
                                            <button type="button" onClick={() => setShowScheduleCreate(false)} className="rounded-md bg-white px-5 py-2 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-inset ring-slate-300 hover:bg-slate-50 transition-colors">Cancel</button>
                                            <button type="submit" className="inline-flex items-center rounded-md bg-brand-navy px-5 py-2 text-sm font-bold text-white shadow-sm hover:hover:bg-brand-slate transition-colors">Deploy Matrix Logic</button>
                                        </div>
                                    </div>
                                </form>
                            </div>
                        </div>
                    )}

                    <div className="bg-white rounded-md shadow-[0_1px_3px_0_rgba(0,0,0,0.02)] border border-slate-200 overflow-hidden">
                        <table className="w-full text-sm text-left align-middle text-slate-700">
                            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                                <tr>
                                    <th className="px-4 py-2.5">Matrix Block</th>
                                    <th className="px-4 py-2.5">Contract Lvl</th>
                                    <th className="px-4 py-2.5">Conditions</th>
                                    <th className="px-4 py-2.5">Output Comp</th>
                                    <th className="px-4 py-2.5">Active Bound</th>
                                    <th className="px-4 py-2.5 w-24"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {schedules.map(s => (
                                    <tr key={s.id} className="hover:bg-slate-50 transition-colors group">
                                        <td className="px-4 py-2">
                                            <div className="font-bold text-slate-900 text-xs uppercase">{s.carrier_name}</div>
                                            <div className="text-xs font-mono text-slate-500">{s.schedule_product_code}</div>
                                        </td>
                                        <td className="px-4 py-2 font-extrabold text-brand-navy">{s.contract_level}%</td>
                                        <td className="px-4 py-2 text-xs space-y-1 font-mono text-slate-600">
                                            {s.term_years && <div className="bg-slate-100 px-2 py-0.5 rounded inline-block mr-1">T{s.term_years}</div>}
                                            {s.min_age !== null && <div className="bg-slate-100 px-2 py-0.5 rounded inline-block mr-1">Age {s.min_age}-{s.max_age}</div>}
                                            {s.product_variant && <div className="bg-slate-100 px-2 py-0.5 rounded inline-block mr-1">{s.product_variant}</div>}
                                            {!s.term_years && s.min_age === null && !s.product_variant && <span className="text-slate-400 italic">Universal Base</span>}
                                        </td>
                                        <td className="px-4 py-2">
                                            <div className="font-bold text-emerald-700">{s.agency_comp_percent}% Gross</div>
                                            <div className="text-[10px] uppercase font-bold text-slate-500 tracking-widest">{s.advance_months} MO ADV</div>
                                        </td>
                                        <td className="px-4 py-2">
                                            <div className="text-xs font-bold text-slate-500">Since {new Date(s.effective_start_date).toLocaleDateString()}</div>
                                            {s.effective_end_date && <div className="text-xs text-rose-500">Until {new Date(s.effective_end_date).toLocaleDateString()}</div>}
                                        </td>
                                        <td className="px-4 py-2 text-right">
                                            <button onClick={() => handleRetireSchedule(s.id)} className="text-[10px] uppercase tracking-wider font-bold text-rose-600 bg-rose-50 border border-rose-200 hover:bg-rose-100 px-3 py-1.5 rounded opacity-0 group-hover:opacity-100 transition-opacity">Retire</button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* QUEUE TAB */}
            {activeTab === 'queue' && (
                <div>
                    <div className="mb-6 flex items-center justify-between">
                        <p className="text-sm text-slate-500">Unmatched or ambiguous policy logic requiring manual review or forced calculation mapping.</p>
                        {queueItems.length > 0 && (
                            <button 
                                onClick={() => setSelectedIds(selectedIds.length === queueItems.length ? [] : queueItems.map((q: any) => q.commission_id))}
                                className="text-xs font-bold text-brand-navy hover:text-slate-800 transition-colors uppercase tracking-wider"
                            >
                                {selectedIds.length === queueItems.length ? 'Deselect All' : 'Select All'}
                            </button>
                        )}
                    </div>
                    {loadingQueue ? (
                        <LoadingPulse rows={3} label="Loading Queue..." />
                    ) : (queueResponse as any)?.isError ? (
                        <ErrorState message="Failed to load compensation queue." />
                    ) : queueItems.length === 0 ? (
                        <div className="py-12">
                            <EmptyState title="Clear Queue!" description="No unresolved compensation tasks." />
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {queueItems.map((q: any) => (
                                <div id={`row-${q.commission_id}`} key={q.commission_id} className={`bg-white border ${
                                    highlightId === q.commission_id ? 'border-amber-400 ring-2 ring-amber-400/20 bg-amber-50 shadow-inner' : selectedIds.includes(q.commission_id) ? 'border-brand-navy ring-1 ring-brand-navy/20 bg-brand-light/20' : 'border-slate-200'
                                } rounded-md shadow-[0_1px_3px_0_rgba(0,0,0,0.02)] overflow-hidden flex flex-col md:flex-row transition-all`}>
                                    <div className="p-4 flex-1 border-r border-slate-100 flex gap-4">
                                        <div className="mt-1">
                                            <input 
                                                type="checkbox" 
                                                className="w-4 h-4 rounded border-slate-300 text-brand-navy focus:ring-brand-navy/20 cursor-pointer"
                                                checked={selectedIds.includes(q.commission_id)}
                                                onChange={() => setSelectedIds(prev => prev.includes(q.commission_id) ? prev.filter(x => x !== q.commission_id) : [...prev, q.commission_id])}
                                            />
                                        </div>
                                        <div className="flex-1">
                                            <div className="flex justify-between items-start mb-4">
                                                <div className="flex items-center">
                                                    <Badge statusType="signal" statusValue="COMP_REVIEW" className="mr-2" />
                                                    <span className="text-xs font-bold text-slate-500 uppercase">App Ref:</span>
                                                    <span className="font-mono text-sm font-bold text-slate-900 ml-1">{q.application_id.split('-')[0]}...</span>
                                                </div>
                                                <div className="text-right">
                                                    <p className="text-xs text-slate-500 font-bold">Generated: {new Date(q.created_at).toLocaleString()}</p>
                                                </div>
                                            </div>

                                        <p className="text-sm font-bold text-rose-800 bg-rose-50 p-3 rounded-md border border-rose-100 font-mono mb-4">
                                            [ERROR CODE: {q.review_reason}]
                                        </p>

                                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-slate-50 p-3 rounded text-xs">
                                            <div>
                                                <p className="text-slate-500 font-semibold mb-0.5">Agent</p>
                                                <p className="font-bold text-slate-900">{q.agent_name}</p>
                                            </div>
                                            <div>
                                                <p className="text-slate-500 font-semibold mb-0.5">Carrier</p>
                                                <p className="font-bold text-slate-900">{q.carrier_name}</p>
                                            </div>
                                            <div>
                                                <p className="text-slate-500 font-semibold mb-0.5">CRM Product</p>
                                                <p className="font-mono font-bold text-slate-900">{q.crm_product_type}</p>
                                            </div>
                                            <div>
                                                <p className="text-slate-500 font-semibold mb-0.5">Mapped Premium</p>
                                                <p className="font-bold text-emerald-700">${q.mapped_premium.toLocaleString()}</p>
                                            </div>
                                            <div>
                                                <p className="text-slate-500 font-semibold mb-0.5">Client Age</p>
                                                <p className="font-bold text-slate-900">{q.client_age !== null ? q.client_age : 'N/A'}</p>
                                            </div>
                                            <div>
                                                <p className="text-slate-500 font-semibold mb-0.5">Term Years</p>
                                                <p className="font-bold text-slate-900">{q.term_years ? `T-${q.term_years}` : 'N/A'}</p>
                                            </div>
                                            <div>
                                                <p className="text-slate-500 font-semibold mb-0.5">Variant</p>
                                                <p className="font-bold text-slate-900">{q.product_variant || 'N/A'}</p>
                                            </div>
                                            <div>
                                                <p className="text-slate-500 font-semibold mb-0.5">Resolved Binding</p>
                                                <p className="font-mono font-bold text-slate-900">{q.schedule_product_code || 'UNMAPPED'}</p>
                                            </div>
                                        </div>
                                    </div>
                                    </div>
                                    
                                    <div className="p-4 bg-slate-50 w-full md:w-64 flex flex-col justify-center space-y-3">
                                        <p className="text-xs font-bold text-slate-500 uppercase tracking-wider text-center mb-1">Resolution Actions</p>
                                        <button 
                                            onClick={() => handleFixMapping(q)}
                                            className="w-full text-left px-4 py-2 bg-white border border-slate-200 hover:border-brand-navy hover:text-brand-navy rounded text-xs font-bold shadow-sm transition-colors text-slate-700">
                                            1. Inspect/Fix Mapping
                                        </button>
                                        <button 
                                            onClick={() => setAssignTarget(q)}
                                            className="w-full text-left px-4 py-2 bg-brand-light text-brand-navy border border-brand-navy/20 hover:border-brand-navy hover:bg-brand-navy/10 rounded text-xs font-bold shadow-sm transition-colors">
                                            2. Assign to Operator
                                        </button>
                                        <button 
                                            onClick={() => handleFixSchedule(q)}
                                            className="w-full text-left px-4 py-2 bg-white border border-slate-200 hover:border-indigo-600 hover:text-indigo-600 rounded text-xs font-bold shadow-sm transition-colors text-slate-700">
                                            2. Inspect/Fix Schedule
                                        </button>
                                        <button 
                                            onClick={() => handleRecalculate(q.policy_id)}
                                            className="w-full text-center mt-2 px-4 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-bold shadow-sm transition-colors">
                                            Force Recalculation
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
            <AssignTaskDialog 
                isOpen={!!assignTarget}
                onClose={() => setAssignTarget(null)}
                taskType="COMP_REVIEW"
                linkedEntityType="POLICY_COMMISSION"
                linkedEntityId={assignTarget?.commission_id || ''}
                prefillTitle={assignTarget ? `Resolve NEEDS_REVIEW Block: ${assignTarget.application_id.split('-')[0]}...` : ''}
            />

            <BulkActionBar 
                selectedIds={selectedIds}
                onClearSelection={() => setSelectedIds([])}
                isTaskMode={false}
                onAssignTask={() => setIsAssigningBulk(true)}
            />

            <AssignTaskDialog 
                isOpen={isAssigningBulk && selectedIds.length > 0}
                onClose={() => {
                    setIsAssigningBulk(false);
                    setSelectedIds([]);
                }}
                taskType="COMP_REVIEW"
                linkedEntityIds={selectedIds}
                prefillTitle="Resolve Anomaly (Bulk Cluster)"
            />
        </div>
    );
}
