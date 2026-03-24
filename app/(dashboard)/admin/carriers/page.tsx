'use client';

import React, { useState, useEffect } from 'react';

type CarrierRow = {
    id: string;
    name: string;
    is_active: boolean;
    commission_rate: number;
    agency_commission_rate: number;
    advanceable_months: number;
    default_agent_commission_rate: number;
    product_type: string;
    effective_date: string;
    created_at: string;
};

export default function AdminCarriersPage() {
    const [carriers, setCarriers] = useState<CarrierRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [showCreate, setShowCreate] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);

    // Create form
    const [name, setName] = useState('');
    const [commissionRate, setCommissionRate] = useState('0');
    const [agencyRate, setAgencyRate] = useState('0');
    const [advMonths, setAdvMonths] = useState('0');
    const [defAgentRate, setDefAgentRate] = useState('0');
    const [prodType, setProdType] = useState('');
    const [effDate, setEffDate] = useState('');

    // Edit form
    const [editName, setEditName] = useState('');
    const [editRate, setEditRate] = useState('0');
    const [editAgencyRate, setEditAgencyRate] = useState('0');
    const [editAdvMonths, setEditAdvMonths] = useState('0');
    const [editDefAgentRate, setEditDefAgentRate] = useState('0');
    const [editProdType, setEditProdType] = useState('');
    const [editEffDate, setEditEffDate] = useState('');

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
                    commission_rate: parseFloat(commissionRate),
                    agency_commission_rate: parseFloat(agencyRate),
                    advanceable_months: parseInt(advMonths, 10),
                    default_agent_commission_rate: parseFloat(defAgentRate),
                    product_type: prodType,
                    effective_date: effDate || null
                })
            });
            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || 'Failed to create');
            }
            setShowCreate(false);
            setName('');
            setCommissionRate('0');
            setAgencyRate('0');
            setAdvMonths('0');
            setDefAgentRate('0');
            setProdType('');
            setEffDate('');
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
                    commission_rate: parseFloat(editRate),
                    agency_commission_rate: parseFloat(editAgencyRate),
                    advanceable_months: parseInt(editAdvMonths, 10),
                    default_agent_commission_rate: parseFloat(editDefAgentRate),
                    product_type: editProdType,
                    effective_date: editEffDate || null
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
        setEditRate(String(c.commission_rate || 0));
        setEditAgencyRate(String(c.agency_commission_rate || 0));
        setEditAdvMonths(String(c.advanceable_months || 0));
        setEditDefAgentRate(String(c.default_agent_commission_rate || 0));
        setEditProdType(c.product_type || '');
        setEditEffDate(c.effective_date ? String(c.effective_date).split('T')[0] : '');
    }

    if (loading) return <div className="p-8 text-gray-400">Loading carrier registry...</div>;

    return (
        <div className="p-8 max-w-[1400px] mx-auto" data-testid="admin-carriers-page">
            <div className="mb-8 flex items-baseline justify-between">
                <div>
                    <h1 className="text-2xl font-black tracking-tight text-brand-navy">Carriers & Economics</h1>
                </div>
                <button className="bg-slate-900 text-white px-4 py-2 rounded-md font-semibold text-sm hover:bg-slate-800 transition-colors transform duration-200 hover:shadow-md active:scale-[0.98]" onClick={() => setShowCreate(!showCreate)}>
                    {showCreate ? 'Cancel' : '+ New Carrier'}
                </button>
            </div>

            {error && <div className="p-4 bg-red-50 text-red-600 rounded-md mb-6 font-semibold">{error}</div>}

            {showCreate && (
                <div className="p-6 mb-8 border border-slate-200 bg-white rounded-xl shadow-sm relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-1 h-full bg-blue-500"></div>
                    <h3 className="text-lg font-bold text-slate-800 mb-4">Add New Carrier Definition</h3>
                    <form onSubmit={handleCreate} className="grid grid-cols-3 gap-6 max-w-4xl">
                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Carrier Name</label>
                                <input required value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Pacific Life" className="w-full border border-slate-300 rounded-md p-2 text-sm" />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Product Type</label>
                                <input value={prodType} onChange={e => setProdType(e.target.value)} placeholder="e.g. IUL, Term" className="w-full border border-slate-300 rounded-md p-2 text-sm" />
                            </div>
                        </div>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Agency Comp (%)</label>
                                <input required type="number" step="0.01" min="0" max="200" value={agencyRate} onChange={e => setAgencyRate(e.target.value)} className="w-full border border-slate-300 rounded-md p-2 text-sm" />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Default Agent Comp (%)</label>
                                <input required type="number" step="0.01" min="0" max="200" value={defAgentRate} onChange={e => setDefAgentRate(e.target.value)} className="w-full border border-slate-300 rounded-md p-2 text-sm" />
                            </div>
                        </div>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Advanceable Months</label>
                                <input required type="number" min="0" max="24" value={advMonths} onChange={e => setAdvMonths(e.target.value)} className="w-full border border-slate-300 rounded-md p-2 text-sm" />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Effective Start Date</label>
                                <input type="date" value={effDate} onChange={e => setEffDate(e.target.value)} className="w-full border border-slate-300 rounded-md p-2 text-sm" />
                            </div>
                        </div>
                        <div className="col-span-3 mt-2">
                            <button type="submit" className="px-8 py-2.5 rounded-md text-white font-semibold text-sm bg-slate-900 hover:bg-slate-800 transition-colors transform duration-200 hover:shadow-md active:scale-[0.98]">Deploy Carrier Economics</button>
                        </div>
                    </form>
                </div>
            )}

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden overflow-x-auto">
                <table className="w-full text-sm text-left min-w-[1000px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 font-semibold tracking-wider">
                        <tr>
                            <th className="px-5 py-4">Carrier & Product</th>
                            <th className="px-5 py-4">Agency Comp</th>
                            <th className="px-5 py-4 w-32">Agent Default</th>
                            <th className="px-5 py-4">Advance</th>
                            <th className="px-5 py-4">Effective</th>
                            <th className="px-5 py-4">Status</th>
                            <th className="px-5 py-4 text-right">Controls</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {carriers.map(c => (
                            <tr key={c.id} className="hover:bg-slate-50/50 transition-colors group">
                                <td className="px-5 py-4 min-w-[200px]">
                                    {editingId === c.id ? (
                                        <div className="space-y-2">
                                            <input value={editName} onChange={e => setEditName(e.target.value)} placeholder="Name" className="border border-blue-300 rounded-md p-1.5 text-sm w-full" />
                                            <input value={editProdType} onChange={e => setEditProdType(e.target.value)} placeholder="Type" className="border border-blue-300 rounded-md p-1.5 text-[11px] w-full" />
                                        </div>
                                    ) : (
                                        <>
                                            <div className="font-bold text-slate-900">{c.name}</div>
                                            {c.product_type && <div className="text-xs text-slate-400 mt-0.5">{c.product_type}</div>}
                                        </>
                                    )}
                                </td>
                                <td className="px-5 py-4">
                                    {editingId === c.id ? (
                                        <input type="number" step="0.01" value={editAgencyRate} onChange={e => setEditAgencyRate(e.target.value)} className="border border-blue-300 rounded-md p-1.5 text-sm w-20" />
                                    ) : (
                                        <span className="font-mono text-slate-700">{c.agency_commission_rate || 0}%</span>
                                    )}
                                </td>
                                <td className="px-5 py-4">
                                    {editingId === c.id ? (
                                        <input type="number" step="0.01" value={editDefAgentRate} onChange={e => setEditDefAgentRate(e.target.value)} className="border border-blue-300 rounded-md p-1.5 text-sm w-20" />
                                    ) : (
                                        <span className="font-mono text-emerald-700">{c.default_agent_commission_rate || 0}%</span>
                                    )}
                                </td>
                                <td className="px-5 py-4">
                                    {editingId === c.id ? (
                                        <input type="number" value={editAdvMonths} onChange={e => setEditAdvMonths(e.target.value)} className="border border-blue-300 rounded-md p-1.5 text-sm w-16" />
                                    ) : (
                                        <span className="text-slate-600">{c.advanceable_months || 0} mos</span>
                                    )}
                                </td>
                                <td className="px-5 py-4">
                                    {editingId === c.id ? (
                                        <input type="date" value={editEffDate} onChange={e => setEditEffDate(e.target.value)} className="border border-blue-300 rounded-md p-1.5 text-[11px]" />
                                    ) : (
                                        <span className="text-[11px] text-slate-500 whitespace-nowrap">{c.effective_date ? String(c.effective_date).split('T')[0] : 'N/A'}</span>
                                    )}
                                </td>
                                <td className="px-5 py-4">
                                    {c.is_active ? (
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
                                            <div className="w-1.5 h-1.5 rounded-full bg-teal-500"></div> Active
                                        </span>
                                    ) : (
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-red-50 text-red-700 border border-red-200">
                                            <div className="w-1.5 h-1.5 rounded-full bg-red-500"></div> Hidden
                                        </span>
                                    )}
                                </td>
                                <td className="px-5 py-4 text-right space-x-2 whitespace-nowrap">
                                    {editingId === c.id ? (
                                        <>
                                            <button onClick={() => handleEdit(c.id)} className="text-xs font-semibold px-3 py-1.5 rounded text-white bg-blue-600 hover:bg-blue-700 transition-colors shadow-sm">Save</button>
                                            <button onClick={() => setEditingId(null)} className="text-xs font-semibold px-3 py-1.5 rounded text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors border border-slate-200">Cancel</button>
                                        </>
                                    ) : (
                                        <>
                                            <button onClick={() => startEditing(c)} className="text-xs font-semibold px-3 py-1.5 rounded text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors opacity-0 group-hover:opacity-100">Edit</button>
                                            <button 
                                                onClick={() => toggleStatus(c.id, c.is_active)}
                                                className={`text-xs font-semibold px-3 py-1.5 rounded transition-colors ${c.is_active ? 'text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200' : 'text-teal-700 hover:text-teal-900 bg-teal-50 hover:bg-teal-100'}`}
                                            >
                                                {c.is_active ? 'Hide' : 'Restore'}
                                            </button>
                                        </>
                                    )}
                                </td>
                            </tr>
                        ))}
                        {carriers.length === 0 && (
                            <tr>
                                <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                                    No carriers configured. Click &quot;+ New Carrier&quot; to establish baseline economics.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
