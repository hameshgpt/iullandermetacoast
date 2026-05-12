'use client';

import React, { useState, useEffect } from 'react';
import { EntityHeader } from '@/components/ui/entity-header';
import { differenceInDays, differenceInHours } from 'date-fns';

export default function AdminCompReviewPage() {
    const [view, setView] = useState<'QUEUE' | 'HISTORY'>('QUEUE');
    const [items, setItems] = useState<any[]>([]);
    const [history, setHistory] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    
    // Filters
    const [filterOrg, setFilterOrg] = useState('');
    const [filterReason, setFilterReason] = useState('');

    // Bulk actions
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

    // Modal state
    const [selectedItem, setSelectedItem] = useState<any | null>(null);
    const [note, setNote] = useState('');
    const [actionLoading, setActionLoading] = useState(false);

    useEffect(() => {
        if (view === 'QUEUE') fetchQueue();
        else fetchHistory();
    }, [view]);

    async function fetchQueue() {
        setLoading(true);
        try {
            const res = await fetch('/api/admin/comp-review');
            if (!res.ok) throw new Error('Failed to fetch review queue');
            const data = await res.json();
            setItems(data.items || []);
            setSelectedIds(new Set());
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    async function fetchHistory() {
        setLoading(true);
        try {
            const res = await fetch('/api/admin/comp-review/history');
            if (!res.ok) throw new Error('Failed to fetch history');
            const data = await res.json();
            setHistory(data.data?.history || []);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    async function handleRecalculate() {
        if (!selectedItem || !note) return;
        setActionLoading(true);
        try {
            const res = await fetch(`/api/admin/comp-review/${selectedItem.id}/recalculate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ note })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error?.message || 'Failed to recalculate');
            
            setSelectedItem(null);
            setNote('');
            fetchQueue();
        } catch (err: any) {
            alert(err.message);
        } finally {
            setActionLoading(false);
        }
    }

    async function handleDismiss() {
        if (!selectedItem || !note) return;
        setActionLoading(true);
        try {
            const res = await fetch(`/api/admin/comp-review/${selectedItem.id}/dismiss`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ note })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error?.message || 'Failed to dismiss');
            
            setSelectedItem(null);
            setNote('');
            fetchQueue();
        } catch (err: any) {
            alert(err.message);
        } finally {
            setActionLoading(false);
        }
    }

    async function handleBulkAction(action: 'RECALCULATE' | 'DISMISS') {
        const bulkNote = prompt(`Enter resolution note for bulk ${action.toLowerCase()}:`);
        if (!bulkNote) return;

        setActionLoading(true);
        try {
            const res = await fetch(`/api/admin/comp-review/bulk`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    commissionIds: Array.from(selectedIds),
                    action,
                    note: bulkNote
                })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error?.message || 'Bulk action failed');
            
            alert(`Success: ${data.data.successCount}, Failed: ${data.data.failCount}`);
            fetchQueue();
        } catch (err: any) {
            alert(err.message);
        } finally {
            setActionLoading(false);
        }
    }

    const toggleSelect = (id: string) => {
        const next = new Set(selectedIds);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        setSelectedIds(next);
    };

    const toggleAll = () => {
        if (selectedIds.size === filteredItems.length) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(filteredItems.map(i => i.id)));
        }
    };

    const formatAging = (createdAt: string) => {
        const d = new Date(createdAt);
        const days = differenceInDays(new Date(), d);
        if (days > 0) return `${days}d`;
        const hours = differenceInHours(new Date(), d);
        return `${hours}h`;
    };

    const orgs = Array.from(new Set(items.map(i => i.organization_name)));
    const reasons = Array.from(new Set(items.map(i => i.review_reason)));

    const filteredItems = items.filter(i => {
        if (filterOrg && i.organization_name !== filterOrg) return false;
        if (filterReason && i.review_reason !== filterReason) return false;
        return true;
    });

    return (
        <div className="w-full relative space-y-6">
            <EntityHeader 
                title="Compensation Review Queue"
                subtitle="Global queue for unresolved commission calculations across all organizations."
            />

            <div className="flex items-center space-x-4 mb-4">
                <div className="bg-slate-100 p-1 rounded-lg flex space-x-1">
                    <button 
                        onClick={() => setView('QUEUE')}
                        className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${view === 'QUEUE' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                        Active Queue
                    </button>
                    <button 
                        onClick={() => setView('HISTORY')}
                        className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${view === 'HISTORY' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                        History Logs
                    </button>
                </div>
            </div>

            {error && <div className="p-4 bg-red-50 text-red-600 rounded-md border border-red-100 text-sm">{error}</div>}

            {view === 'QUEUE' && (
                <>
                    <div className="flex flex-col sm:flex-row gap-4 mb-4">
                        <select 
                            value={filterOrg} 
                            onChange={e => setFilterOrg(e.target.value)}
                            className="p-2 border border-slate-200 rounded-md text-sm"
                        >
                            <option value="">All Organizations</option>
                            {orgs.map(o => <option key={o} value={o}>{o}</option>)}
                        </select>
                        
                        <select 
                            value={filterReason} 
                            onChange={e => setFilterReason(e.target.value)}
                            className="p-2 border border-slate-200 rounded-md text-sm"
                        >
                            <option value="">All Reasons</option>
                            {reasons.map(r => <option key={r} value={r}>{r}</option>)}
                        </select>

                        {selectedIds.size > 0 && (
                            <div className="flex items-center space-x-2 ml-auto">
                                <span className="text-sm font-medium text-slate-600">{selectedIds.size} selected</span>
                                <button 
                                    onClick={() => handleBulkAction('RECALCULATE')}
                                    disabled={actionLoading}
                                    className="px-3 py-1.5 text-sm bg-brand-navy text-white rounded-md hover:bg-brand-navy/90 disabled:opacity-50"
                                >
                                    Bulk Recalculate
                                </button>
                                <button 
                                    onClick={() => handleBulkAction('DISMISS')}
                                    disabled={actionLoading}
                                    className="px-3 py-1.5 text-sm border border-slate-200 bg-white text-slate-700 rounded-md hover:bg-slate-50 disabled:opacity-50"
                                >
                                    Bulk Dismiss
                                </button>
                            </div>
                        )}
                    </div>

                    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                        {loading ? (
                            <div className="p-8 text-slate-400 text-center">Loading queue...</div>
                        ) : (
                            <table className="w-full text-sm text-left align-middle border-collapse">
                                <thead className="bg-[#fafafb] border-b border-slate-200 text-slate-400 font-medium tracking-wide text-[12px]">
                                    <tr>
                                        <th className="px-4 py-3.5 w-10">
                                            <input 
                                                type="checkbox" 
                                                checked={selectedIds.size === filteredItems.length && filteredItems.length > 0}
                                                onChange={toggleAll}
                                                className="rounded border-slate-300"
                                            />
                                        </th>
                                        <th className="px-6 py-3.5 whitespace-nowrap">Organization</th>
                                        <th className="px-6 py-3.5 whitespace-nowrap">Agent / Client</th>
                                        <th className="px-6 py-3.5 whitespace-nowrap text-right">Premium</th>
                                        <th className="px-6 py-3.5 whitespace-nowrap">Reason</th>
                                        <th className="px-6 py-3.5 whitespace-nowrap text-right">Aging</th>
                                        <th className="px-6 py-3.5 whitespace-nowrap text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredItems.map(item => (
                                        <tr key={item.id} className="hover:bg-slate-50/50">
                                            <td className="px-4 py-4">
                                                <input 
                                                    type="checkbox" 
                                                    checked={selectedIds.has(item.id)}
                                                    onChange={() => toggleSelect(item.id)}
                                                    className="rounded border-slate-300"
                                                />
                                            </td>
                                            <td className="px-6 py-4 font-medium text-slate-800">{item.organization_name}</td>
                                            <td className="px-6 py-4">
                                                <div className="font-medium text-slate-800">{item.agent_name}</div>
                                                <div className="text-[12px] text-slate-500">Client: {item.client_name}</div>
                                                <div className="text-[11px] text-slate-400">{item.carrier_name} - {item.product_type}</div>
                                            </td>
                                            <td className="px-6 py-4 text-right font-mono font-medium text-slate-800">
                                                ${parseFloat(item.annual_premium).toFixed(2)}
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="inline-flex items-center rounded-md bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20">
                                                    {item.review_reason}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-right text-slate-500 font-medium text-xs">
                                                {formatAging(item.created_at)}
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <button 
                                                    onClick={() => setSelectedItem(item)}
                                                    className="text-[13px] font-medium text-brand-navy hover:underline"
                                                >
                                                    Resolve
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                    {filteredItems.length === 0 && (
                                        <tr>
                                            <td colSpan={7} className="px-6 py-8 text-center text-slate-400">Queue is empty.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        )}
                    </div>
                </>
            )}

            {view === 'HISTORY' && (
                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                    {loading ? (
                        <div className="p-8 text-slate-400 text-center">Loading history...</div>
                    ) : (
                        <table className="w-full text-sm text-left align-middle border-collapse">
                            <thead className="bg-[#fafafb] border-b border-slate-200 text-slate-400 font-medium tracking-wide text-[12px]">
                                <tr>
                                    <th className="px-6 py-3.5 whitespace-nowrap">Date</th>
                                    <th className="px-6 py-3.5 whitespace-nowrap">Organization</th>
                                    <th className="px-6 py-3.5 whitespace-nowrap">Actor</th>
                                    <th className="px-6 py-3.5 whitespace-nowrap">Action</th>
                                    <th className="px-6 py-3.5 whitespace-nowrap">Status</th>
                                    <th className="px-6 py-3.5">Note</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {history.map(item => (
                                    <tr key={item.id} className="hover:bg-slate-50/50">
                                        <td className="px-6 py-4 text-slate-500 text-xs">
                                            {new Date(item.created_at).toLocaleString()}
                                        </td>
                                        <td className="px-6 py-4 font-medium text-slate-800">{item.organization_name}</td>
                                        <td className="px-6 py-4">{item.actor_first_name} {item.actor_last_name}</td>
                                        <td className="px-6 py-4">
                                            <span className="font-mono text-[11px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                                                {item.action_type}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className={`inline-flex items-center rounded-md px-2 py-1 text-[11px] font-bold uppercase tracking-wider ${
                                                item.resolution_status === 'CALCULATED' ? 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20' :
                                                'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20'
                                            }`}>
                                                {item.resolution_status}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-slate-600 max-w-xs truncate" title={item.note}>
                                            {item.note}
                                        </td>
                                    </tr>
                                ))}
                                {history.length === 0 && (
                                    <tr>
                                        <td colSpan={6} className="px-6 py-8 text-center text-slate-400">No history found.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    )}
                </div>
            )}

            {selectedItem && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-xl shadow-xl max-w-lg w-full overflow-hidden">
                        <div className="p-6 border-b border-slate-100">
                            <h3 className="text-lg font-semibold text-slate-800">Resolve Review Item</h3>
                            <p className="text-[13px] text-slate-500 mt-1">Provide a resolution note before recalculating or dismissing.</p>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="bg-slate-50 p-4 rounded-lg border border-slate-100 text-sm space-y-2">
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Reason</span>
                                    <span className="font-medium text-amber-700">{selectedItem.review_reason}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Agent</span>
                                    <span className="font-medium">{selectedItem.agent_name}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Organization</span>
                                    <span className="font-medium">{selectedItem.organization_name}</span>
                                </div>
                            </div>
                            
                            <div>
                                <label className="block text-[13px] font-medium text-slate-700 mb-1.5">Resolution Note</label>
                                <textarea 
                                    value={note}
                                    onChange={e => setNote(e.target.value)}
                                    placeholder="Explain the changes made (e.g. 'Added missing contract for Carrier X')"
                                    className="w-full border border-slate-200 rounded-lg p-3 text-sm focus:ring-2 focus:ring-brand-accent/50 outline-none"
                                    rows={3}
                                    required
                                />
                            </div>
                        </div>
                        <div className="p-6 border-t border-slate-100 flex items-center justify-between bg-slate-50">
                            <button 
                                onClick={() => { setSelectedItem(null); setNote(''); }}
                                className="text-[13px] font-medium text-slate-500 hover:text-slate-700"
                            >
                                Cancel
                            </button>
                            <div className="space-x-3">
                                <button 
                                    onClick={handleDismiss}
                                    disabled={!note || actionLoading}
                                    className="px-4 py-2 text-[13px] font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                                >
                                    Dismiss (Force Calculate)
                                </button>
                                <button 
                                    onClick={handleRecalculate}
                                    disabled={!note || actionLoading}
                                    className="px-4 py-2 text-[13px] font-medium rounded-md bg-brand-navy text-white hover:bg-brand-navy/90 disabled:opacity-50"
                                >
                                    {actionLoading ? 'Running...' : 'Recalculate'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
