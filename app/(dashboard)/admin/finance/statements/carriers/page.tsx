'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { EntityHeader } from '@/components/ui/entity-header';

type Batch = {
    id: string;
    carrier_name: string | null;
    statement_date: string;
    statement_period: string | null;
    source_filename: string | null;
    status: string;
    total_rows: number;
    matched_rows: number;
    unmatched_rows: number;
    applied_rows: number;
    variance_rows: number;
    chargeback_rows: number;
    total_commission_amount: string;
    total_chargeback_amount: string;
    uploaded_by_name: string;
    created_at: string;
};

type StatementRow = {
    id: string;
    source_row_number: number;
    policy_number: string | null;
    client_first_name: string | null;
    client_last_name: string | null;
    agent_name: string | null;
    carrier_name: string | null;
    premium_amount: string | null;
    commission_amount: string | null;
    chargeback_amount: string | null;
    match_status: string;
    match_confidence: string | null;
    match_method: string | null;
    variance_amount: string | null;
    variance_reason: string | null;
    matched_commission_status: string | null;
    matched_agent_name: string | null;
    matched_premium: string | null;
};

const statusColors: Record<string, string> = {
    MATCHED: 'bg-emerald-900/30 text-emerald-400 ring-emerald-600/20',
    UNMATCHED: 'bg-rose-900/30 text-rose-400 ring-red-600/20',
    AMOUNT_VARIANCE: 'bg-amber-900/30 text-amber-300 ring-amber-600/20',
    CHARGEBACK: 'bg-rose-900/30 text-rose-400 ring-red-600/20',
    NEEDS_REVIEW: 'bg-amber-900/30 text-amber-300 ring-amber-600/20',
    APPLIED: 'bg-blue-900/30 text-blue-700 ring-blue-600/20',
    PENDING: 'bg-slate-800 text-slate-600 ring-slate-300',
    SKIPPED: 'bg-slate-800 text-slate-400 ring-slate-200',
};

const batchStatusColors: Record<string, string> = {
    UPLOADED: 'bg-slate-100 text-slate-600',
    MATCHING: 'bg-blue-900/30 text-blue-600',
    PREVIEW_READY: 'bg-amber-900/30 text-amber-300',
    PARTIALLY_APPLIED: 'bg-amber-900/30 text-amber-300',
    FULLY_APPLIED: 'bg-emerald-900/30 text-emerald-400',
    CANCELLED: 'bg-rose-900/30 text-rose-400',
};

export default function CarrierStatementsPage() {
    const [view, setView] = useState<'BATCHES' | 'DETAIL'>('BATCHES');
    const [batches, setBatches] = useState<Batch[]>([]);
    const [selectedBatch, setSelectedBatch] = useState<Batch | null>(null);
    const [rows, setRows] = useState<StatementRow[]>([]);
    const [rowSummary, setRowSummary] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [actionLoading, setActionLoading] = useState(false);
    const [selectedRowIds, setSelectedRowIds] = useState<Set<string>>(new Set());
    const [statusFilter, setStatusFilter] = useState('');

    useEffect(() => { fetchBatches(); }, []);

    async function fetchBatches() {
        setLoading(true);
        try {
            const res = await fetch('/api/commissions/statements');
            const data = await res.json();
            if (!res.ok) throw new Error(data.error?.message || 'Failed to fetch');
            setBatches(data.data || []);
        } catch (e: any) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }

    const fetchBatchDetail = useCallback(async (batchId: string) => {
        setLoading(true);
        try {
            const url = statusFilter
                ? `/api/commissions/statements/${batchId}?status=${statusFilter}`
                : `/api/commissions/statements/${batchId}`;
            const res = await fetch(url);
            const data = await res.json();
            if (!res.ok) throw new Error(data.error?.message || 'Failed to fetch');
            setSelectedBatch(data.data.batch);
            setRows(data.data.rows || []);
            setRowSummary(data.data.summary || null);
            setSelectedRowIds(new Set());
        } catch (e: any) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }, [statusFilter]);

    function openBatch(batch: Batch) {
        setView('DETAIL');
        fetchBatchDetail(batch.id);
    }

    async function handleRunMatching() {
        if (!selectedBatch) return;
        setActionLoading(true);
        try {
            const res = await fetch(`/api/commissions/statements/${selectedBatch.id}/match`, { method: 'POST' });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error?.message || 'Matching failed');
            alert(`Matching complete: ${data.data.matched} matched, ${data.data.unmatched} unmatched, ${data.data.variance} variance, ${data.data.chargebacks} chargebacks, ${data.data.needsReview} review`);
            fetchBatchDetail(selectedBatch.id);
        } catch (e: any) {
            alert(e.message);
        } finally {
            setActionLoading(false);
        }
    }

    async function handleApplySelected() {
        if (!selectedBatch || selectedRowIds.size === 0) return;
        if (!confirm(`Apply ${selectedRowIds.size} selected matches to commission records? This will update commission rows.`)) return;
        setActionLoading(true);
        try {
            const res = await fetch(`/api/commissions/statements/${selectedBatch.id}/apply`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ statement_row_ids: Array.from(selectedRowIds) })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error?.message || 'Apply failed');
            alert(`Applied: ${data.data.applied}, Skipped: ${data.data.skipped}${data.data.errors?.length ? `, Errors: ${data.data.errors.length}` : ''}`);
            fetchBatchDetail(selectedBatch.id);
        } catch (e: any) {
            alert(e.message);
        } finally {
            setActionLoading(false);
        }
    }

    const toggleRow = (id: string) => {
        const next = new Set(selectedRowIds);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        setSelectedRowIds(next);
    };

    const toggleAll = () => {
        const applyable = rows.filter(r => ['MATCHED', 'AMOUNT_VARIANCE', 'CHARGEBACK'].includes(r.match_status));
        if (selectedRowIds.size === applyable.length) {
            setSelectedRowIds(new Set());
        } else {
            setSelectedRowIds(new Set(applyable.map(r => r.id)));
        }
    };

    return (
        <div className="w-full relative space-y-6">
            <EntityHeader
                title="Carrier Statement Import"
                subtitle="Upload, match, and reconcile carrier commission statements."
            />

            {error && <div className="p-4 bg-rose-900/30 text-rose-400 rounded-md border border-rose-800/50 text-sm">{error}</div>}

            {view === 'BATCHES' && (
                <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
                    {loading ? (
                        <div className="p-8 text-slate-400 text-center">Loading batches...</div>
                    ) : (
                        <table className="w-full text-sm text-left align-middle border-collapse">
                            <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-medium tracking-wide text-[12px]">
                                <tr>
                                    <th className="px-6 py-3.5 whitespace-nowrap">Carrier</th>
                                    <th className="px-6 py-3.5 whitespace-nowrap">Statement Date</th>
                                    <th className="px-6 py-3.5 whitespace-nowrap">File</th>
                                    <th className="px-6 py-3.5 whitespace-nowrap text-center">Rows</th>
                                    <th className="px-6 py-3.5 whitespace-nowrap text-center">Matched</th>
                                    <th className="px-6 py-3.5 whitespace-nowrap text-center">Unmatched</th>
                                    <th className="px-6 py-3.5 whitespace-nowrap text-right">Commission</th>
                                    <th className="px-6 py-3.5 whitespace-nowrap">Status</th>
                                    <th className="px-6 py-3.5 whitespace-nowrap">Uploaded</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800">
                                {batches.map(b => (
                                    <tr key={b.id} className="hover:bg-slate-800/40/50 cursor-pointer" onClick={() => openBatch(b)}>
                                        <td className="px-6 py-4 font-medium text-slate-200">{b.carrier_name || '—'}</td>
                                        <td className="px-6 py-4 text-slate-600">{b.statement_date}</td>
                                        <td className="px-6 py-4 text-[12px] text-slate-500 max-w-[200px] truncate">{b.source_filename || '—'}</td>
                                        <td className="px-6 py-4 text-center font-mono text-slate-300">{b.total_rows}</td>
                                        <td className="px-6 py-4 text-center font-mono text-emerald-400">{b.matched_rows}</td>
                                        <td className="px-6 py-4 text-center font-mono text-rose-400">{b.unmatched_rows}</td>
                                        <td className="px-6 py-4 text-right font-mono text-slate-200">${parseFloat(b.total_commission_amount || '0').toFixed(2)}</td>
                                        <td className="px-6 py-4">
                                            <span className={`inline-flex items-center rounded-md px-2 py-1 text-[11px] font-bold uppercase tracking-wider ring-1 ring-inset ${batchStatusColors[b.status] || 'bg-slate-800 text-slate-600'}`}>
                                                {b.status}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-xs text-slate-500">{b.uploaded_by_name}</td>
                                    </tr>
                                ))}
                                {batches.length === 0 && (
                                    <tr>
                                        <td colSpan={9} className="px-6 py-8 text-center text-slate-400">No carrier statements uploaded yet.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    )}
                </div>
            )}

            {view === 'DETAIL' && selectedBatch && (
                <>
                    <div className="flex items-center space-x-4 mb-4">
                        <button
                            onClick={() => { setView('BATCHES'); fetchBatches(); }}
                            className="text-sm font-medium text-slate-500 hover:text-slate-300"
                        >
                            ← Back to Batches
                        </button>
                        <div className="flex-1" />
                        <span className={`inline-flex items-center rounded-md px-2 py-1 text-[11px] font-bold uppercase tracking-wider ring-1 ring-inset ${batchStatusColors[selectedBatch.status] || 'bg-slate-800 text-slate-600'}`}>
                            {selectedBatch.status}
                        </span>
                    </div>

                    <div className="bg-slate-900 rounded-xl border border-slate-800 p-6 space-y-4">
                        <h3 className="text-lg font-semibold text-slate-200">
                            {selectedBatch.carrier_name || 'Unknown Carrier'} — {selectedBatch.statement_date}
                        </h3>

                        {/* Summary cards */}
                        {rowSummary && (
                            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
                                {[
                                    { label: 'Total', value: rowSummary.total_rows, color: 'text-slate-300' },
                                    { label: 'Matched', value: rowSummary.matched, color: 'text-emerald-400' },
                                    { label: 'Unmatched', value: rowSummary.unmatched, color: 'text-rose-400' },
                                    { label: 'Variance', value: rowSummary.variance, color: 'text-amber-300' },
                                    { label: 'Chargebacks', value: rowSummary.chargebacks, color: 'text-rose-400' },
                                    { label: 'Review', value: rowSummary.needs_review, color: 'text-amber-300' },
                                    { label: 'Applied', value: rowSummary.applied, color: 'text-blue-600' },
                                    { label: 'Pending', value: rowSummary.pending, color: 'text-slate-400' },
                                ].map(card => (
                                    <div key={card.label} className="bg-slate-800 rounded-lg p-3 border border-slate-800">
                                        <div className="text-[11px] text-slate-400 uppercase font-medium tracking-wider">{card.label}</div>
                                        <div className={`text-xl font-bold ${card.color}`}>{card.value}</div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Actions */}
                        <div className="flex items-center space-x-3">
                            {['UPLOADED', 'PREVIEW_READY'].includes(selectedBatch.status) && (
                                <button
                                    onClick={handleRunMatching}
                                    disabled={actionLoading}
                                    className="px-4 py-2 text-sm font-medium rounded-md bg-brand-navy text-white hover:bg-brand-navy/90 disabled:opacity-50"
                                >
                                    {actionLoading ? 'Matching...' : selectedBatch.status === 'PREVIEW_READY' ? 'Re-run Matching' : 'Run Matching'}
                                </button>
                            )}

                            {selectedRowIds.size > 0 && (
                                <button
                                    onClick={handleApplySelected}
                                    disabled={actionLoading}
                                    className="px-4 py-2 text-sm font-medium rounded-md bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                                >
                                    Apply {selectedRowIds.size} Selected
                                </button>
                            )}

                            <select
                                value={statusFilter}
                                onChange={e => { setStatusFilter(e.target.value); fetchBatchDetail(selectedBatch.id); }}
                                className="ml-auto p-2 border border-slate-800 rounded-md text-sm"
                            >
                                <option value="">All Statuses</option>
                                {['PENDING', 'MATCHED', 'UNMATCHED', 'AMOUNT_VARIANCE', 'CHARGEBACK', 'NEEDS_REVIEW', 'APPLIED', 'SKIPPED'].map(s => (
                                    <option key={s} value={s}>{s}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Rows table */}
                    <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
                        {loading ? (
                            <div className="p-8 text-slate-400 text-center">Loading rows...</div>
                        ) : (
                            <table className="w-full text-sm text-left align-middle border-collapse">
                                <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-medium tracking-wide text-[12px]">
                                    <tr>
                                        <th className="px-4 py-3.5 w-10">
                                            <input
                                                type="checkbox"
                                                checked={selectedRowIds.size > 0}
                                                onChange={toggleAll}
                                                className="rounded border-slate-700"
                                            />
                                        </th>
                                        <th className="px-4 py-3.5">#</th>
                                        <th className="px-4 py-3.5">Policy</th>
                                        <th className="px-4 py-3.5">Client</th>
                                        <th className="px-4 py-3.5">Agent</th>
                                        <th className="px-4 py-3.5 text-right">Premium</th>
                                        <th className="px-4 py-3.5 text-right">Commission</th>
                                        <th className="px-4 py-3.5">Status</th>
                                        <th className="px-4 py-3.5">Confidence</th>
                                        <th className="px-4 py-3.5">Variance</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800">
                                    {rows.map(row => (
                                        <tr key={row.id} className="hover:bg-slate-800/40/50">
                                            <td className="px-4 py-3">
                                                {['MATCHED', 'AMOUNT_VARIANCE', 'CHARGEBACK'].includes(row.match_status) && (
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedRowIds.has(row.id)}
                                                        onChange={() => toggleRow(row.id)}
                                                        className="rounded border-slate-700"
                                                    />
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-xs text-slate-400">{row.source_row_number}</td>
                                            <td className="px-4 py-3 font-mono text-xs text-slate-300">{row.policy_number || '—'}</td>
                                            <td className="px-4 py-3 text-slate-200">
                                                {row.client_first_name} {row.client_last_name}
                                                {row.matched_agent_name && (
                                                    <div className="text-[11px] text-slate-400">System: {row.matched_agent_name}</div>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-slate-600">{row.agent_name || '—'}</td>
                                            <td className="px-4 py-3 text-right font-mono text-slate-300">
                                                {row.premium_amount ? `$${parseFloat(row.premium_amount).toFixed(2)}` : '—'}
                                            </td>
                                            <td className="px-4 py-3 text-right font-mono font-medium text-slate-200">
                                                {row.commission_amount ? `$${parseFloat(row.commission_amount).toFixed(2)}` : '—'}
                                                {row.chargeback_amount && parseFloat(row.chargeback_amount) > 0 && (
                                                    <div className="text-[11px] text-rose-400">-${parseFloat(row.chargeback_amount).toFixed(2)} CB</div>
                                                )}
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ring-1 ring-inset ${statusColors[row.match_status] || 'bg-slate-800 text-slate-600'}`}>
                                                    {row.match_status}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-[11px] text-slate-500">
                                                {row.match_confidence || '—'}
                                                {row.match_method && <div className="text-[10px] text-slate-400">{row.match_method}</div>}
                                            </td>
                                            <td className="px-4 py-3">
                                                {row.variance_amount && parseFloat(row.variance_amount) !== 0 ? (
                                                    <span className="font-mono text-xs text-amber-300">${parseFloat(row.variance_amount).toFixed(2)}</span>
                                                ) : '—'}
                                                {row.variance_reason && (
                                                    <div className="text-[10px] text-slate-400 max-w-[200px] truncate" title={row.variance_reason}>{row.variance_reason}</div>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                    {rows.length === 0 && (
                                        <tr>
                                            <td colSpan={10} className="px-6 py-8 text-center text-slate-400">No rows found.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}
