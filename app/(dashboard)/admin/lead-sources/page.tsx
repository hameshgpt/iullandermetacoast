'use client';

import React, { useState, useEffect } from 'react';

type LeadSourceRow = {
    id: string;
    name: string;
    is_active: boolean;
    sort_order: number;
    created_at: string;
};

export default function AdminLeadSourcesPage() {
    const [sources, setSources] = useState<LeadSourceRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [showCreate, setShowCreate] = useState(false);

    // Form
    const [name, setName] = useState('');
    const [sortOrder, setSortOrder] = useState('0');

    // Edit State
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editName, setEditName] = useState('');
    const [editSortOrder, setEditSortOrder] = useState('0');

    useEffect(() => {
        fetchSources();
    }, []);

    async function fetchSources() {
        try {
            const res = await fetch('/api/lead-sources?all=true');
            if (!res.ok) throw new Error('Failed to fetch lead sources');
            const json = await res.json();
            setSources(json.data || json || []);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    async function handleCreate(e: React.FormEvent) {
        e.preventDefault();
        try {
            const res = await fetch('/api/lead-sources', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, sort_order: parseInt(sortOrder, 10) })
            });
            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || 'Failed to create');
            }
            setShowCreate(false);
            setName('');
            setSortOrder('0');
            fetchSources();
        } catch (err: any) {
            alert(err.message);
        }
    }

    function startEdit(s: LeadSourceRow) {
        setEditingId(s.id);
        setEditName(s.name);
        setEditSortOrder(s.sort_order.toString());
    }

    async function handleEditSave(id: string) {
        try {
            const res = await fetch(`/api/lead-sources`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id, name: editName, sort_order: parseInt(editSortOrder, 10) })
            });
            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || 'Failed to update');
            }
            setEditingId(null);
            fetchSources();
        } catch (err: any) {
            alert(err.message);
        }
    }

    async function toggleStatus(id: string, currentStatus: boolean) {
        if (!confirm(`Are you sure you want to ${currentStatus ? 'disable' : 'reactivate'} this lead source? Disabled sources won't show in the dropdown, but historical reports will preserve them.`)) return;
        try {
            const res = await fetch(`/api/lead-sources`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id, is_active: !currentStatus })
            });
            if (!res.ok) throw new Error('Failed to update status');
            fetchSources();
        } catch (err: any) {
            alert(err.message);
        }
    }

    if (loading) return <div className="p-8 text-slate-400">Loading tracking matrix...</div>;

    return (
        <div className="p-8 max-w-5xl mx-auto" data-testid="admin-leadsources-page">
            <div className="mb-8 flex items-baseline justify-between">
                <div>
                    <h1 className="text-2xl font-black tracking-tight text-brand-navy">Lead Sources</h1>
                </div>
                <button className="bg-slate-900 text-white px-4 py-2 rounded-md font-semibold text-sm hover:bg-slate-800 transition-colors transform duration-200 hover:shadow-md active:scale-[0.98]" onClick={() => setShowCreate(!showCreate)}>
                    {showCreate ? 'Cancel' : '+ New Source'}
                </button>
            </div>

            {error && <div className="p-4 bg-red-500/10 text-red-400 rounded-md mb-6 font-semibold">{error}</div>}

            {showCreate && (
                <div className="p-6 mb-8 border border-slate-800 bg-slate-900 rounded-xl shadow-xl relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-1 h-full bg-blue-500"></div>
                    <h3 className="text-lg font-bold text-slate-200 mb-4">Provision Lead Channel</h3>
                    <form onSubmit={handleCreate} className="grid grid-cols-2 gap-4 max-w-md">
                        <div>
                            <label className="block text-xs font-semibold text-slate-400 mb-1 uppercase tracking-wider">Source Name</label>
                            <input required value={name} onChange={e => setName(e.target.value)} placeholder="e.g. FACEBOOK_ADS" className="w-full bg-slate-800 border border-slate-700 text-slate-200 placeholder-slate-500 rounded-md p-2 text-sm" />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-400 mb-1 uppercase tracking-wider">Sort Priority</label>
                            <input required type="number" value={sortOrder} onChange={e => setSortOrder(e.target.value)} className="w-full bg-slate-800 border border-slate-700 text-slate-200 placeholder-slate-500 rounded-md p-2 text-sm" />
                        </div>
                        <div className="col-span-2 mt-2">
                            <button type="submit" className="w-full py-2.5 rounded-md text-white font-semibold text-sm bg-slate-900 hover:bg-slate-800 transition-colors transform duration-200 hover:shadow-md active:scale-[0.98]">Deploy Channel</button>
                        </div>
                    </form>
                </div>
            )}

            <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 overflow-hidden">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-950/60 border-b border-slate-800 text-xs uppercase text-slate-400 font-semibold tracking-wider">
                        <tr>
                            <th className="px-6 py-4">Lead Source Name</th>
                            <th className="px-6 py-4">Sort Order</th>
                            <th className="px-6 py-4">Status</th>
                            <th className="px-6 py-4 text-right">Controls</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                        {sources.map(s => {
                            const isEditing = editingId === s.id;
                            return (
                                <tr key={s.id} className="hover:bg-slate-800/40 transition-colors">
                                    <td className="px-6 py-4">
                                        {isEditing ? (
                                            <input autoFocus className="bg-slate-800 border border-slate-700 text-slate-200 px-2 py-1 text-sm rounded w-full" value={editName} onChange={e => setEditName(e.target.value)} />
                                        ) : (
                                            <>
                                                <div className="font-bold text-slate-100">{s.name}</div>
                                                <div className="text-xs text-slate-500 font-mono mt-0.5">{s.id.split('-')[0]}***</div>
                                            </>
                                        )}
                                    </td>
                                    <td className="px-6 py-4">
                                        {isEditing ? (
                                            <input type="number" className="bg-slate-800 border border-slate-700 text-slate-200 px-2 py-1 text-sm rounded w-20" value={editSortOrder} onChange={e => setEditSortOrder(e.target.value)} />
                                        ) : (
                                            <span className="inline-flex px-2 py-1 rounded text-[11px] font-bold bg-slate-800 text-slate-400 border border-slate-700">Sort: {s.sort_order}</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4">
                                        {s.is_active ? (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-teal-500/10 text-teal-400 border border-teal-500/20">
                                                <div className="w-1.5 h-1.5 rounded-full bg-teal-500"></div> Active
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-red-500/10 text-red-400 border border-red-500/20">
                                                <div className="w-1.5 h-1.5 rounded-full bg-red-500"></div> Inactive
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 text-right space-x-2 whitespace-nowrap">
                                        {isEditing ? (
                                            <>
                                                <button onClick={() => handleEditSave(s.id)} className="text-xs font-semibold px-3 py-1.5 rounded bg-brand-blue text-white hover:bg-blue-600 transition-colors shadow-xl">Save</button>
                                                <button onClick={() => setEditingId(null)} className="text-xs font-semibold px-3 py-1.5 rounded bg-slate-800 text-slate-400 hover:bg-slate-700 transition-colors border border-slate-700">Cancel</button>
                                            </>
                                        ) : (
                                            <>
                                                <button onClick={() => startEdit(s)} className="text-xs font-semibold px-3 py-1.5 rounded transition-colors text-blue-400 hover:bg-blue-500/10">Edit</button>
                                                <button 
                                                    onClick={() => toggleStatus(s.id, s.is_active)} 
                                                    className={`text-xs font-semibold px-3 py-1.5 rounded transition-colors ${s.is_active ? 'text-slate-400 hover:text-slate-100 bg-slate-800 hover:bg-slate-700' : 'text-teal-400 hover:text-teal-300 bg-teal-500/10 hover:bg-teal-500/20'}`}
                                                >
                                                    {s.is_active ? 'Disable' : 'Reactivate'}
                                                </button>
                                            </>
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                        {sources.length === 0 && (
                            <tr>
                                <td colSpan={4} className="px-6 py-10 text-center text-slate-400">
                                    No dynamic lead sources configured yet.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
