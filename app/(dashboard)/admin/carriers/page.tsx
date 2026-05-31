'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { Pencil, LayoutGrid } from 'lucide-react';

type CarrierRow = {
    id: string;
    name: string;
    classification?: string;
    is_active: boolean;
    agency_commission_rate: number;
    advanceable_months: number;
    default_agent_commission_rate: number;
    product_type: string;
    effective_date: string;
    created_at: string;
    mapping_count?: number;
    schedule_count?: number;
};

export default function AdminCarriersPage() {
    const [carriers, setCarriers] = useState<CarrierRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [showCreate, setShowCreate] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);

    // Create form
    const [name, setName] = useState('');
    const [classification, setClassification] = useState('agency_writing');
    const [agencyRate, setAgencyRate] = useState('0');
    const [advMonths, setAdvMonths] = useState('0');
    const [defAgentRate, setDefAgentRate] = useState('0');

    // Edit form
    const [editName, setEditName] = useState('');
    const [editClassification, setEditClassification] = useState('');
    const [editAgencyRate, setEditAgencyRate] = useState('0');
    const [editAdvMonths, setEditAdvMonths] = useState('0');
    const [editDefAgentRate, setEditDefAgentRate] = useState('0');

    useEffect(() => {
        fetchCarriers();
    }, []);

    async function fetchCarriers() {
        try {
            const res = await fetch('/api/carriers?all=true');
            if (!res.ok) throw new Error('Failed to fetch carriers');
            const data = await res.json();
            setCarriers(data || []);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    async function handleCreate(e: React.FormEvent) {
        e.preventDefault();
        try {
            const res = await fetch('/api/carriers', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    name, 
                    classification: classification || null,
                    agency_commission_rate: parseFloat(agencyRate),
                    advanceable_months: parseInt(advMonths, 10),
                    default_agent_commission_rate: parseFloat(defAgentRate)
                })
            });
            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || 'Failed to create');
            }
            setShowCreate(false);
            setName('');
            setClassification('agency_writing');
            setAgencyRate('0');
            setAdvMonths('0');
            setDefAgentRate('0');
            fetchCarriers();
        } catch (err: any) {
            alert(err.message);
        }
    }

    async function handleEdit(id: string) {
        try {
            const res = await fetch('/api/carriers', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    id, 
                    name: editName, 
                    classification: editClassification || null,
                    agency_commission_rate: parseFloat(editAgencyRate),
                    advanceable_months: parseInt(editAdvMonths, 10),
                    default_agent_commission_rate: parseFloat(editDefAgentRate)
                })
            });
            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || 'Failed to update');
            }
            setEditingId(null);
            fetchCarriers();
        } catch (err: any) {
            alert(err.message);
        }
    }

    async function toggleStatus(id: string, currentStatus: boolean) {
        if (!confirm(`Are you sure you want to ${currentStatus ? 'hide' : 'restore'} this carrier? ${currentStatus ? 'It will no longer appear in agent dropdowns, but existing policies will retain the carrier reference.' : 'It will appear in agent dropdowns again.'}`)) return;
        try {
            const res = await fetch('/api/carriers', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id, is_active: !currentStatus })
            });
            if (!res.ok) throw new Error('Failed to update status');
            fetchCarriers();
        } catch (err: any) {
            alert(err.message);
        }
    }

    function startEditing(c: CarrierRow) {
        setEditingId(c.id);
        setEditName(c.name);
        setEditClassification(c.classification || '');
        setEditAgencyRate(String(c.agency_commission_rate || 0));
        setEditAdvMonths(String(c.advanceable_months || 0));
        setEditDefAgentRate(String(c.default_agent_commission_rate || 0));
    }

    if (loading) return <div className="p-8 text-slate-500">Loading carrier registry...</div>;

    return (
        <div className="p-8 max-w-[1400px] mx-auto" data-testid="admin-carriers-page">
            <div className="mb-8 flex items-end justify-between border-b border-slate-800 pb-6">
                <div>
                    <h1 className="text-2xl font-black tracking-tight text-brand-navy">Carriers &amp; Economics</h1>
                    <p className="mt-1 text-sm text-slate-400">Configure institutional baselines, product mappings, and commission matrices.</p>
                </div>
                <button className="bg-brand-navy text-white px-5 py-2.5 rounded-md font-bold text-sm shadow-xl hover:hover:bg-brand-slate transition-colors" onClick={() => setShowCreate(!showCreate)}>
                    {showCreate ? 'Close Form' : 'Add New Carrier'}
                </button>
            </div>

            {error && <div className="p-4 bg-red-500/10 text-red-400 rounded-md mb-6 font-semibold">{error}</div>}

            {showCreate && (
                <div className="mb-8 border border-slate-800 bg-slate-900 rounded-2xl shadow-xl overflow-hidden animate-in fade-in slide-in-from-top-2">
                    <div className="bg-slate-950/60 px-6 py-4 border-b border-slate-800">
                        <h3 className="text-lg font-bold text-brand-navy">Add New Carrier Definition</h3>
                    </div>
                    <div className="p-6">
                        <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                            <div>
                                <label className="block text-sm font-semibold leading-6 text-slate-100">Carrier Name</label>
                                <input required value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Pacific Life" className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-200 bg-slate-800 placeholder-slate-500" />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold leading-6 text-slate-100">Classification</label>
                                <select required value={classification} onChange={e => setClassification(e.target.value)} className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-200 bg-slate-800">
                                    <option value="agency_writing">Agency Writing</option>
                                    <option value="intercept_target">Intercept Target</option>
                                    <option value="">Legacy / Unclassified</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-semibold leading-6 text-slate-100">Agency Comp (%)</label>
                                <input required type="number" step="0.01" min="0" max="250" value={agencyRate} onChange={e => setAgencyRate(e.target.value)} className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-200 bg-slate-800 placeholder-slate-500" />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold leading-6 text-slate-100">Default Agent Comp (%)</label>
                                <input required type="number" step="0.01" min="0" max="250" value={defAgentRate} onChange={e => setDefAgentRate(e.target.value)} className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-200 bg-slate-800 placeholder-slate-500" />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold leading-6 text-slate-100">Advanceable Months</label>
                                <input required type="number" min="0" max="24" value={advMonths} onChange={e => setAdvMonths(e.target.value)} className="mt-1 block w-full rounded-md border-slate-700 shadow-xl focus:border-brand-navy focus:ring-brand-navy sm:text-sm border px-3 py-2 text-slate-200 bg-slate-800 placeholder-slate-500" />
                            </div>
                            <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-3 pt-6 border-t border-slate-800 mt-2">
                                <button type="button" onClick={() => setShowCreate(false)} className="rounded-md bg-slate-800 px-5 py-2 text-sm font-semibold text-slate-300 shadow-xl ring-1 ring-inset ring-slate-700 hover:bg-slate-700 transition-colors">Cancel</button>
                                <button type="submit" className="inline-flex items-center rounded-md bg-brand-navy px-5 py-2 text-sm font-bold text-white shadow-xl hover:hover:bg-brand-slate transition-colors">Deploy Economics</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {carriers.length === 0 ? (
                <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 p-12">
                    <EmptyState 
                        title="Carrier Configurations Empty" 
                        description="No institutional carriers configured. Establish product baselines and commission matrices." 
                        icon={<LayoutGrid className="w-6 h-6 text-slate-400" />}
                        action={
                            <button className="bg-brand-navy text-white px-5 py-2 rounded-md font-bold text-sm shadow-xl hover:bg-brand-slate transition-colors" onClick={() => setShowCreate(true)}>
                                Add New Carrier
                            </button>
                        }
                    />
                </div>
            ) : (
                <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 overflow-hidden overflow-x-auto">
                    <table className="w-full text-sm text-left min-w-[1000px]">
                        <thead className="bg-slate-950/60 border-b border-slate-800 text-[12px] text-slate-400 font-medium tracking-wide">
                            <tr>
                                <th className="px-4 py-2.5">Carrier</th>
                                <th className="px-4 py-2.5">Status</th>
                                <th className="px-4 py-2.5 text-center">Mappings</th>
                                <th className="px-4 py-2.5 text-center">Schedules</th>
                                <th className="px-4 py-2.5 text-center">Matrices</th>
                                <th className="px-4 py-2.5 text-right">Baseline Defaults</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                            {carriers.map(c => (
                                <tr key={c.id} className="hover:bg-slate-800/40 transition-colors group">
                                    <td className="px-4 py-2 min-w-[200px]">
                                        {editingId === c.id ? (
                                            <div className="space-y-2">
                                                <input value={editName} onChange={e => setEditName(e.target.value)} placeholder="Name" className="border border-brand-navy/30 focus:border-brand-navy focus:ring-brand-navy rounded-md p-1.5 text-sm w-full shadow-xl bg-slate-800 text-slate-200 placeholder-slate-500" />
                                                <select value={editClassification} onChange={e => setEditClassification(e.target.value)} className="border border-brand-navy/30 focus:border-brand-navy focus:ring-brand-navy rounded-md p-1.5 text-xs w-full shadow-xl bg-slate-800 text-slate-200">
                                                    <option value="agency_writing">Agency Writing</option>
                                                    <option value="intercept_target">Intercept Target</option>
                                                    <option value="">Unclassified</option>
                                                </select>
                                            </div>
                                        ) : (
                                            <div>
                                                <div className="font-bold text-slate-100">{c.name}</div>
                                                {c.classification === 'agency_writing' && <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold bg-blue-500/10 text-blue-400 border border-blue-500/20">Agency Writing</span>}
                                                {c.classification === 'intercept_target' && <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold bg-orange-500/10 text-orange-400 border border-orange-500/20">Intercept Target</span>}
                                            </div>
                                        )}
                                    </td>
                                    <td className="px-4 py-2">
                                        <Badge variant={c.is_active ? 'active' : 'issue'}>{c.is_active ? 'Active' : 'Hidden'}</Badge>
                                    </td>
                                    
                                    <td className="px-4 py-2 text-center">
                                        <Link href={`/admin/compensation?activeTab=mappings&carrierId=${c.id}`} className={`font-mono font-bold text-sm hover:underline ${c.mapping_count && c.mapping_count > 0 ? 'text-brand-navy' : 'text-slate-400'}`}>
                                            {c.mapping_count || 0}
                                        </Link>
                                    </td>
                                    
                                    <td className="px-4 py-2 text-center">
                                        <Link href={`/admin/compensation?activeTab=schedules&carrierId=${c.id}`} className={`font-mono font-bold text-sm hover:underline ${c.schedule_count && c.schedule_count > 0 ? 'text-brand-navy' : 'text-slate-400'}`}>
                                            {c.schedule_count || 0}
                                        </Link>
                                    </td>

                                    <td className="px-4 py-2 text-center">
                                        <Link href={`/admin/compensation?carrierId=${c.id}`} className="inline-block px-3 py-1.5 bg-slate-800 border border-slate-700 hover:border-brand-navy hover:text-brand-navy text-slate-400 rounded text-[12px] font-medium shadow-xl transition-colors tracking-wide">
                                            Manage
                                        </Link>
                                    </td>

                                    <td className="px-4 py-2 text-right">
                                        {editingId === c.id ? (
                                            <div className="flex flex-col items-end gap-2 bg-slate-800 p-4 rounded-lg border border-slate-700 shadow-xl">
                                                <div className="flex items-center gap-3">
                                                    <span className="text-[12px] font-medium text-slate-400 w-16 text-right mb-1">Agency:</span>
                                                    <input type="number" step="0.01" value={editAgencyRate} onChange={e => setEditAgencyRate(e.target.value)} className="border border-brand-navy/30 focus:border-brand-navy focus:ring-brand-navy rounded-md shadow-xl p-1.5 text-xs w-20 text-right bg-slate-800 text-slate-200" />
                                                </div>
                                                <div className="flex items-center gap-3">
                                                    <span className="text-[12px] font-medium text-slate-400 w-16 text-right mb-1">Agent:</span>
                                                    <input type="number" step="0.01" value={editDefAgentRate} onChange={e => setEditDefAgentRate(e.target.value)} className="border border-brand-navy/30 focus:border-brand-navy focus:ring-brand-navy rounded-md shadow-xl p-1.5 text-xs w-20 text-right bg-slate-800 text-slate-200" />
                                                </div>
                                                <div className="flex items-center gap-3">
                                                    <span className="text-[12px] font-medium text-slate-400 w-16 text-right mb-1">Advance:</span>
                                                    <input type="number" value={editAdvMonths} onChange={e => setEditAdvMonths(e.target.value)} className="border border-brand-navy/30 focus:border-brand-navy focus:ring-brand-navy rounded-md shadow-xl p-1.5 text-xs w-20 text-right bg-slate-800 text-slate-200" />
                                                </div>
                                                <div className="flex gap-2 mt-4 w-full justify-end border-t border-slate-800 pt-3">
                                                    <button onClick={() => setEditingId(null)} className="text-xs font-bold px-4 py-1.5 rounded-md text-slate-400 border border-slate-700 hover:bg-slate-800 shadow-xl transition-colors">Cancel</button>
                                                    <button onClick={() => handleEdit(c.id)} className="text-xs font-bold px-4 py-1.5 rounded-md text-white bg-brand-navy hover:bg-brand-slate shadow-xl transition-colors">Save</button>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="space-y-1 group/defaults w-full flex flex-col items-end">
                                                <div className="text-xs font-mono font-semibold text-brand-navy">Agency: <span className="text-slate-100">{c.agency_commission_rate || 0}%</span></div>
                                                <div className="text-xs font-mono font-semibold text-brand-navy">Agent: <span className="text-slate-100">{c.default_agent_commission_rate || 0}%</span></div>
                                                <div className="text-[12px] font-medium text-slate-400 tracking-wide">{c.advanceable_months || 0} Month Advance</div>
                                                <div className="pt-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-3">
                                                    <button onClick={() => toggleStatus(c.id, c.is_active)} className="text-[11px] font-medium text-slate-400 hover:text-slate-300 transition-colors tracking-wide">{c.is_active ? 'Hide' : 'Restore'}</button>
                                                    <button onClick={() => startEditing(c)} className="text-[11px] font-medium text-brand-navy hover:text-brand-slate transition-colors tracking-wide flex items-center gap-1 group/edit"><Pencil className="w-3 h-3 text-slate-400 group-hover/edit:text-brand-navy" />Edit Defaults</button>
                                                </div>
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
