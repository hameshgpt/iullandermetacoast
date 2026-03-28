'use client';

import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';

export default function AdminCompensationPage() {
    const searchParams = useSearchParams();
    const initialTab = searchParams?.get('queue') === 'NEEDS_REVIEW' ? 'queue' : 'mappings';
    const [activeTab, setActiveTab] = useState<'mappings' | 'schedules' | 'queue'>(initialTab);

    // Mappings Data
    const [mappings, setMappings] = useState<any[]>([]);
    const [carriers, setCarriers] = useState<any[]>([]);
    const [loadingMappings, setLoadingMappings] = useState(false);

    // Schedules Data
    const [schedules, setSchedules] = useState<any[]>([]);
    const [loadingSchedules, setLoadingSchedules] = useState(false);

    // Queue Data
    const [queueItems, setQueueItems] = useState<any[]>([]);
    const [loadingQueue, setLoadingQueue] = useState(false);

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

    useEffect(() => {
        if (activeTab === 'mappings') fetchMappings();
        if (activeTab === 'schedules') fetchSchedules();
        if (activeTab === 'queue') fetchQueue();
    }, [activeTab]);

    async function fetchCarriers() {
        const res = await fetch('/api/carriers?all=true');
        if (res.ok) {
            setCarriers(await res.json());
        }
    }

    async function fetchMappings() {
        setLoadingMappings(true);
        const res = await fetch('/api/admin/compensation/mappings');
        if (res.ok) setMappings(await res.json());
        setLoadingMappings(false);
    }

    async function fetchSchedules() {
        setLoadingSchedules(true);
        const res = await fetch('/api/admin/compensation/schedules?active_only=true');
        if (res.ok) setSchedules(await res.json());
        setLoadingSchedules(false);
    }

    async function fetchQueue() {
        setLoadingQueue(true);
        const res = await fetch('/api/commissions?compStatus=NEEDS_REVIEW');
        if (res.ok) {
            const data = await res.json();
            setQueueItems(data.data || []);
        }
        setLoadingQueue(false);
    }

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

    return (
        <div className="p-8 max-w-[1400px] mx-auto fade-in">
            <div className="mb-8 border-b border-slate-200">
                <h1 className="text-2xl font-black tracking-tight text-brand-navy mb-4">Compensation Maintenance</h1>
                <div className="flex gap-6">
                    <button 
                        className={`pb-3 font-semibold text-sm transition-all border-b-2 ${activeTab === 'mappings' ? 'border-brand-navy text-brand-navy' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                        onClick={() => setActiveTab('mappings')}
                    >
                        Carrier Mappings
                    </button>
                    <button 
                        className={`pb-3 font-semibold text-sm transition-all border-b-2 ${activeTab === 'schedules' ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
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
                        <button className="bg-slate-900 text-white px-4 py-2 rounded-md font-semibold text-sm hover:bg-slate-800 transition-colors" onClick={() => setShowMappingCreate(!showMappingCreate)}>
                            {showMappingCreate ? 'Cancel' : '+ Bind Product Mapping'}
                        </button>
                    </div>

                    {showMappingCreate && (
                        <div className="p-6 mb-8 border border-slate-200 bg-white rounded-xl shadow-sm relative overflow-hidden">
                            <div className="absolute top-0 left-0 w-1 h-full bg-slate-900"></div>
                            <h3 className="text-lg font-bold text-slate-800 mb-4">New Carrier Binding</h3>
                            <form onSubmit={handleCreateMapping} className="grid grid-cols-3 gap-6">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 mb-1">Carrier</label>
                                    <select required value={mapCarrierId} onChange={e => setMapCarrierId(e.target.value)} className="w-full border border-slate-300 rounded-md p-2 text-sm">
                                        <option value="">-- Select --</option>
                                        {carriers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 mb-1">CRM Product Type</label>
                                    <input required value={mapCrmType} onChange={e => setMapCrmType(e.target.value)} placeholder="e.g. TERM" className="w-full border border-slate-300 rounded-md p-2 text-sm" />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 mb-1">Carrier System Code</label>
                                    <input required value={mapSystemCode} onChange={e => setMapSystemCode(e.target.value)} placeholder="e.g. T-100-BASE" className="w-full border border-slate-300 rounded-md p-2 text-sm" />
                                </div>
                                <div className="col-span-3">
                                    <button type="submit" className="px-6 py-2 rounded-md text-white font-semibold text-sm bg-slate-900 hover:bg-slate-800">Save Binding</button>
                                </div>
                            </form>
                        </div>
                    )}

                    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 font-semibold tracking-wider">
                                <tr>
                                    <th className="px-5 py-4">Carrier</th>
                                    <th className="px-5 py-4">CRM Product Type (Standardized)</th>
                                    <th className="px-5 py-4">Engine Matrix Key</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {mappings.map(m => (
                                    <tr key={m.id} className="hover:bg-slate-50">
                                        <td className="px-5 py-3 font-bold text-slate-900">{m.carrier_name}</td>
                                        <td className="px-5 py-3 font-mono text-sm text-slate-600">{m.crm_product_type}</td>
                                        <td className="px-5 py-3 font-mono text-emerald-700">{m.schedule_product_code}</td>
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
                        <button className="bg-indigo-600 text-white px-4 py-2 rounded-md font-semibold text-sm hover:bg-indigo-700 transition-colors" onClick={() => setShowScheduleCreate(!showScheduleCreate)}>
                            {showScheduleCreate ? 'Cancel' : '+ Deploy Matrix Row'}
                        </button>
                    </div>

                    {showScheduleCreate && (
                        <div className="p-6 mb-8 border border-indigo-200 bg-white rounded-xl shadow-sm relative overflow-hidden">
                            <div className="absolute top-0 left-0 w-1 h-full bg-indigo-500"></div>
                            <h3 className="text-lg font-bold text-slate-800 mb-4 text-indigo-900">Push Matrix Update</h3>
                            <form onSubmit={handleCreateSchedule} className="grid grid-cols-4 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 mb-1">Mapping Assignment</label>
                                    <select required value={schedMappingId} onChange={e => setSchedMappingId(e.target.value)} className="w-full border border-slate-300 rounded-md p-2 text-sm bg-slate-50">
                                        <option value="">-- Select Mapping --</option>
                                        {mappings.map(m => <option key={m.id} value={m.id}>{m.carrier_name} - {m.schedule_product_code}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 mb-1">Contract Level %</label>
                                    <input required type="number" min="0" max="250" value={schedContractLevel} onChange={e => setSchedContractLevel(e.target.value)} className="w-full border border-slate-300 rounded-md p-2 text-sm" />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 mb-1">Agency Grid Comp %</label>
                                    <input required type="number" step="0.01" min="0" max="250" value={schedAgencyPerc} onChange={e => setSchedAgencyPerc(e.target.value)} className="w-full border border-slate-300 rounded-md p-2 text-sm" />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 mb-1">Agent Advance Mos</label>
                                    <input required type="number" min="0" max="18" value={schedAdvMonths} onChange={e => setSchedAdvMonths(e.target.value)} className="w-full border border-slate-300 rounded-md p-2 text-sm" />
                                </div>

                                {/* Precision Conditions */}
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 mb-1">Term Length (Optional)</label>
                                    <input type="number" placeholder="e.g. 20" value={schedTerm} onChange={e => setSchedTerm(e.target.value)} className="w-full border border-slate-300 rounded-md p-2 text-sm" />
                                </div>
                                <div className="col-span-2 grid grid-cols-2 gap-2">
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-500 mb-1">Min Age</label>
                                        <input type="number" placeholder="0" value={schedAgeMin} onChange={e => setSchedAgeMin(e.target.value)} className="w-full border border-slate-300 rounded-md p-2 text-sm" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-500 mb-1">Max Age</label>
                                        <input type="number" placeholder="100" value={schedAgeMax} onChange={e => setSchedAgeMax(e.target.value)} className="w-full border border-slate-300 rounded-md p-2 text-sm" />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 mb-1">Product Variant Code</label>
                                    <input placeholder="e.g. STANDARD" value={schedVariant} onChange={e => setSchedVariant(e.target.value)} className="w-full border border-slate-300 rounded-md p-2 text-sm uppercase" />
                                </div>

                                {/* Versioning */}
                                <div className="col-span-4 border-t border-slate-200 mt-2 pt-4 flex gap-4 items-end">
                                    <div className="w-1/4">
                                        <label className="block text-xs font-bold text-slate-700 mb-1">Effective Start Date (Blank = Immediate)</label>
                                        <input type="date" value={schedStartDate} onChange={e => setSchedStartDate(e.target.value)} className="w-full border border-indigo-300 rounded-md p-2 text-sm bg-indigo-50" />
                                    </div>
                                    <button type="submit" className="px-6 py-2 rounded-md text-white font-semibold text-sm bg-indigo-600 hover:bg-indigo-700">Deploy Version</button>
                                    <p className="text-xs text-slate-400 font-medium ml-4 pb-2">If this identical key exists, system will reject unless previous is end-dated.</p>
                                </div>
                            </form>
                        </div>
                    )}

                    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 font-semibold tracking-wider">
                                <tr>
                                    <th className="px-5 py-4">Matrix Block</th>
                                    <th className="px-5 py-4">Contract Lvl</th>
                                    <th className="px-5 py-4">Conditions</th>
                                    <th className="px-5 py-4">Output Comp</th>
                                    <th className="px-5 py-4">Active Bound</th>
                                    <th className="px-5 py-4 w-20"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {schedules.map(s => (
                                    <tr key={s.id} className="hover:bg-indigo-50/30 group">
                                        <td className="px-5 py-3">
                                            <div className="font-bold text-slate-900 text-xs uppercase">{s.carrier_name}</div>
                                            <div className="text-xs font-mono text-slate-500">{s.schedule_product_code}</div>
                                        </td>
                                        <td className="px-5 py-3 font-extrabold text-brand-navy">{s.contract_level}%</td>
                                        <td className="px-5 py-3 text-xs space-y-1 font-mono text-slate-600">
                                            {s.term_years && <div className="bg-slate-100 px-2 py-0.5 rounded inline-block mr-1">T{s.term_years}</div>}
                                            {s.min_age !== null && <div className="bg-slate-100 px-2 py-0.5 rounded inline-block mr-1">Age {s.min_age}-{s.max_age}</div>}
                                            {s.product_variant && <div className="bg-slate-100 px-2 py-0.5 rounded inline-block mr-1">{s.product_variant}</div>}
                                            {!s.term_years && s.min_age === null && !s.product_variant && <span className="text-slate-400 italic">Universal Base</span>}
                                        </td>
                                        <td className="px-5 py-3">
                                            <div className="font-bold text-emerald-700">{s.agency_comp_percent}% Gross</div>
                                            <div className="text-xs text-slate-500">{s.advance_months}M Adv</div>
                                        </td>
                                        <td className="px-5 py-3">
                                            <div className="text-xs font-bold text-slate-500">Since {new Date(s.effective_start_date).toLocaleDateString()}</div>
                                            {s.effective_end_date && <div className="text-xs text-rose-500">Until {new Date(s.effective_end_date).toLocaleDateString()}</div>}
                                        </td>
                                        <td className="px-5 py-3 text-right">
                                            <button onClick={() => handleRetireSchedule(s.id)} className="text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 rounded opacity-0 group-hover:opacity-100 transition-opacity">Retire</button>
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
                    <div className="mb-6">
                        <p className="text-sm text-slate-500">Unmatched or ambiguous policy logic requiring manual review or forced calculation mapping.</p>
                    </div>
                    {queueItems.length === 0 ? (
                        <div className="p-12 text-center text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-300">
                            Clear queue! No unresolved compensation tasks.
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {queueItems.map(q => (
                                <div key={q.id} className="bg-white border border-rose-200 rounded-xl p-5 shadow-sm">
                                    <div className="flex justify-between items-start mb-3">
                                        <div>
                                            <span className="bg-rose-100 text-rose-700 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded mr-2">Needs Review</span>
                                            <span className="font-mono text-sm font-bold text-slate-900 border-b border-slate-300 pb-0.5">{q.policy_number}</span>
                                        </div>
                                        <a href={`/policies/${q.policy_id}`} target="_blank" rel="noreferrer" className="text-xs font-bold text-blue-600 hover:text-blue-800">Assign Override →</a>
                                    </div>
                                    <p className="text-sm text-slate-700 bg-rose-50 p-3 rounded-lg border border-rose-100 font-mono">
                                        {q.review_reason}
                                    </p>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
