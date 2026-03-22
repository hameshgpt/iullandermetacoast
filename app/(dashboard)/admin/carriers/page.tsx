'use client';

import React, { useState, useEffect } from 'react';

type CarrierRow = {
    id: string;
    name: string;
    is_active: boolean;
    commission_rate: number;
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

    // Edit form
    const [editName, setEditName] = useState('');
    const [editRate, setEditRate] = useState('0');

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
                body: JSON.stringify({ name, commission_rate: parseFloat(commissionRate) })
            });
            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || 'Failed to create');
            }
            setShowCreate(false);
            setName('');
            setCommissionRate('0');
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
                body: JSON.stringify({ id, name: editName, commission_rate: parseFloat(editRate) })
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
    }

    if (loading) return <div className="p-8 text-gray-400">Loading carrier registry...</div>;

    return (
        <div className="p-8 max-w-5xl mx-auto" data-testid="admin-carriers-page">
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-3xl font-black text-slate-900 tracking-tight">Carrier Management</h1>
                    <p className="text-sm text-slate-500 mt-1">Manage approved carrier partners and agent commission schedules.</p>
                </div>
                <button className="bg-slate-900 text-white px-4 py-2 rounded-md font-semibold text-sm hover:bg-slate-800 transition-colors" onClick={() => setShowCreate(!showCreate)}>
                    {showCreate ? 'Cancel' : '+ New Carrier'}
                </button>
            </div>

            {error && <div className="p-4 bg-red-50 text-red-600 rounded-md mb-6 font-semibold">{error}</div>}

            {showCreate && (
                <div className="p-6 mb-8 border border-slate-200 bg-white rounded-xl shadow-sm relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-1 h-full bg-blue-500"></div>
                    <h3 className="text-lg font-bold text-slate-800 mb-4">Add New Carrier</h3>
                    <form onSubmit={handleCreate} className="grid grid-cols-2 gap-4 max-w-md">
                        <div>
                            <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Carrier Name</label>
                            <input required value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Pacific Life" className="w-full border border-slate-300 rounded-md p-2 text-sm" />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Commission Rate (%)</label>
                            <input required type="number" step="0.01" min="0" max="100" value={commissionRate} onChange={e => setCommissionRate(e.target.value)} className="w-full border border-slate-300 rounded-md p-2 text-sm" />
                        </div>
                        <div className="col-span-2 mt-2">
                            <button type="submit" className="w-full py-2.5 rounded-md text-white font-semibold text-sm bg-slate-900 hover:bg-slate-800 transition-colors">Add Carrier</button>
                        </div>
                    </form>
                </div>
            )}

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 font-semibold tracking-wider">
                        <tr>
                            <th className="px-6 py-4">Carrier Name</th>
                            <th className="px-6 py-4">Commission Rate</th>
                            <th className="px-6 py-4">Status</th>
                            <th className="px-6 py-4 text-right">Controls</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {carriers.map(c => (
                            <tr key={c.id} className="hover:bg-slate-50/50 transition-colors">
                                <td className="px-6 py-4">
                                    {editingId === c.id ? (
                                        <input value={editName} onChange={e => setEditName(e.target.value)} className="border border-blue-300 rounded-md p-1.5 text-sm w-full" />
                                    ) : (
                                        <div className="font-bold text-slate-900">{c.name}</div>
                                    )}
                                </td>
                                <td className="px-6 py-4">
                                    {editingId === c.id ? (
                                        <input type="number" step="0.01" min="0" max="100" value={editRate} onChange={e => setEditRate(e.target.value)} className="border border-blue-300 rounded-md p-1.5 text-sm w-24" />
                                    ) : (
                                        <span className="inline-flex px-2.5 py-1 rounded text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                            {c.commission_rate || 0}%
                                        </span>
                                    )}
                                </td>
                                <td className="px-6 py-4">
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
                                <td className="px-6 py-4 text-right space-x-2">
                                    {editingId === c.id ? (
                                        <>
                                            <button onClick={() => handleEdit(c.id)} className="text-xs font-semibold px-3 py-1.5 rounded text-white bg-blue-600 hover:bg-blue-700 transition-colors">Save</button>
                                            <button onClick={() => setEditingId(null)} className="text-xs font-semibold px-3 py-1.5 rounded text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors">Cancel</button>
                                        </>
                                    ) : (
                                        <>
                                            <button onClick={() => startEditing(c)} className="text-xs font-semibold px-3 py-1.5 rounded text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors">Edit</button>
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
                                <td colSpan={4} className="px-6 py-10 text-center text-slate-500">
                                    No carriers configured yet. Click &quot;+ New Carrier&quot; to add one.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
