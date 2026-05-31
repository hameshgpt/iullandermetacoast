'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { EntityHeader } from '@/components/ui/entity-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { MetricCard } from '@/components/ui/metric-card';
import { differenceInDays, differenceInHours } from 'date-fns';

// ── Review Reason Mapping ──
const REASON_LABELS: Record<string, string> = {
    'NO_ACTIVE_ORG_USER_COMP_RULE': 'No active agent comp rule found',
    'NO_ACTIVE_ORG_CONTRACT': 'No active org contract',
    'MISSING_COMMISSION_AMOUNT': 'Missing commission amount',
    'MISSING_ORG_CONTEXT': 'Missing org context',
    'NO_MAPPING': 'No carrier/product mapping',
    'NO_SCHEDULE_MATCH': 'No compensation schedule match',
    'UNKNOWN_AGENT_PAYOUT_CLASS': 'Unknown payout class',
    'INVALID_INPUT_COMBINATION': 'Invalid input data',
    'MULTIPLE_MATCHING_COMP_RULES': 'Multiple matching rules (ambiguous)',
    'MANAGER_MISSING_PERSONAL_CONTRACT_SCHEDULE': 'Manager missing personal contract schedule',
};

function formatReviewReason(raw: string | null): { label: string; badges: { code: string; label: string; detail?: string }[] } {
    if (!raw) return { label: 'Unknown', badges: [] };

    // Split compound reasons on "; "
    const parts = raw.split('; ').map(p => p.trim()).filter(Boolean);
    const badges: { code: string; label: string; detail?: string }[] = [];

    for (const part of parts) {
        // Check for pattern like "CHARGEBACK: some detail" or "POST_DATED: draft date X"
        const colonIdx = part.indexOf(': ');
        if (colonIdx > 0) {
            const prefix = part.substring(0, colonIdx).trim();
            const detail = part.substring(colonIdx + 2).trim();

            if (prefix === 'POST_DATED') {
                badges.push({ code: 'POST_DATED', label: 'Post-dated payment', detail });
            } else if (prefix === 'CHARGEBACK') {
                badges.push({ code: 'CHARGEBACK', label: 'Chargeback / non-payable', detail });
            } else if (prefix === 'NOTES_REVIEW') {
                badges.push({ code: 'NOTES_REVIEW', label: 'Notes require review', detail });
            } else if (REASON_LABELS[prefix]) {
                badges.push({ code: prefix, label: REASON_LABELS[prefix], detail });
            } else {
                badges.push({ code: prefix, label: prefix, detail });
            }
        } else {
            // Exact code match
            const label = REASON_LABELS[part] || part;
            badges.push({ code: part, label });
        }
    }

    const label = badges.map(b => b.label + (b.detail ? ` (${b.detail})` : '')).join(' · ');
    return { label, badges };
}

// ── Badge Colors (dark theme) ──
function reasonBadgeClass(code: string): string {
    if (code.includes('CHARGEBACK')) return 'bg-rose-900/30 text-rose-400 ring-rose-800/50';
    if (code.includes('POST_DATED')) return 'bg-blue-900/30 text-blue-400 ring-blue-800/50';
    if (code.includes('NOTES_REVIEW')) return 'bg-purple-900/30 text-purple-400 ring-purple-800/50';
    if (code.includes('MISSING')) return 'bg-amber-900/30 text-amber-400 ring-amber-800/50';
    if (code.includes('NO_ACTIVE')) return 'bg-orange-900/30 text-orange-400 ring-orange-800/50';
    return 'bg-slate-800/50 text-slate-400 ring-slate-700/50';
}

const fmt = (v: any) => v != null ? `$${parseFloat(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—';
const parseArrayField = (v: any): string => {
    if (Array.isArray(v)) return v.filter(Boolean).join(', ');
    if (typeof v === 'string') return v.replace(/^\{|\}$/g, '').split(',').filter(Boolean).join(', ');
    return '';
};
const fmtPhone = (phone: string | null, normalized: string | null) => {
    const raw = phone || normalized?.replace('+1', '') || null;
    if (!raw) return '—';
    const d = raw.replace(/\D/g, '');
    if (d.length === 10) return `(${d.slice(0,3)}) ${d.slice(3,6)}-${d.slice(6)}`;
    if (d.length === 11 && d[0] === '1') return `(${d.slice(1,4)}) ${d.slice(4,7)}-${d.slice(7)}`;
    return raw;
};

export default function AdminCompReviewPage() {
    const [view, setView] = useState<'QUEUE' | 'HISTORY' | 'GAP_REPORT'>('QUEUE');
    const [items, setItems] = useState<any[]>([]);
    const [history, setHistory] = useState<any[]>([]);
    const [gapReport, setGapReport] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    // Filters
    const [filterOrg, setFilterOrg] = useState('');
    const [filterReason, setFilterReason] = useState('');

    // Bulk actions
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

    // Detail drawer
    const [drawerItem, setDrawerItem] = useState<any | null>(null);
    const [drawerDetail, setDrawerDetail] = useState<any | null>(null);
    const [drawerLoading, setDrawerLoading] = useState(false);

    // Action state
    const [actionLoading, setActionLoading] = useState(false);
    const [actionNote, setActionNote] = useState('');
    const [commissionAmountInput, setCommissionAmountInput] = useState('');
    const [activeAction, setActiveAction] = useState<string | null>(null);

    // Bulk confirmation modal
    const [bulkModal, setBulkModal] = useState<{
        action: string;
        label: string;
        description: string;
        statusChange: string;
        payableChange: boolean;
    } | null>(null);
    const [bulkNote, setBulkNote] = useState('');

    // Legacy modal state for compatibility
    const [selectedItem, setSelectedItem] = useState<any | null>(null);
    const [note, setNote] = useState('');

    useEffect(() => {
        if (view === 'QUEUE') fetchQueue();
        else if (view === 'HISTORY') fetchHistory();
        else if (view === 'GAP_REPORT') fetchGapReport();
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

    async function fetchGapReport() {
        setLoading(true);
        try {
            const res = await fetch('/api/admin/comp-review/gap-report');
            if (!res.ok) throw new Error('Failed to fetch gap report');
            const data = await res.json();
            setGapReport(data.report || []);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    async function openDrawer(item: any) {
        setDrawerItem(item);
        setDrawerDetail(null);
        setDrawerLoading(true);
        setActionNote('');
        setCommissionAmountInput('');
        setActiveAction(null);
        try {
            const res = await fetch(`/api/admin/comp-review/${item.id}/detail`);
            if (res.ok) {
                const data = await res.json();
                setDrawerDetail(data.detail);
            }
        } catch { /* fallback to queue item data */ }
        setDrawerLoading(false);
    }

    function closeDrawer() {
        setDrawerItem(null);
        setDrawerDetail(null);
        setActionNote('');
        setActiveAction(null);
    }

    async function executeAction(action: string, opts?: { commission_amount?: number }) {
        if (!drawerItem || !actionNote.trim()) return;
        setActionLoading(true);
        try {
            const body: any = { action, note: actionNote };
            if (opts?.commission_amount != null) body.commission_amount = opts.commission_amount;

            const res = await fetch(`/api/admin/comp-review/${drawerItem.id}/resolve`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error?.message || 'Action failed');

            closeDrawer();
            fetchQueue();
        } catch (err: any) {
            alert(err.message);
        } finally {
            setActionLoading(false);
        }
    }

    // Legacy handlers for backward compat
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
            if (!res.ok) throw new Error(data.error?.message || 'Failed');
            setSelectedItem(null); setNote(''); fetchQueue();
        } catch (err: any) { alert(err.message); }
        finally { setActionLoading(false); }
    }

    async function handleBulkAction(action: string) {
        if (!bulkNote.trim()) return;
        setActionLoading(true);
        try {
            const res = await fetch(`/api/admin/comp-review/bulk`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ commissionIds: Array.from(selectedIds), action, note: bulkNote })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error?.message || 'Bulk action failed');
            alert(`Success: ${data.data.successCount}, Failed: ${data.data.failCount}`);
            setBulkModal(null);
            setBulkNote('');
            fetchQueue();
        } catch (err: any) { alert(err.message); }
        finally { setActionLoading(false); }
    }

    function openBulkConfirmation(action: string) {
        const BULK_ACTIONS: Record<string, { label: string; description: string; statusChange: string; payableChange: boolean }> = {
            'MARK_CHARGEBACK': {
                label: 'Mark Chargeback / Non-Payable',
                description: 'Sets commission_status to CHARGEBACK, comp_status to CALCULATED, and clears review_reason. These rows will be removed from the review queue and excluded from payable totals.',
                statusChange: 'commission_status → CHARGEBACK, comp_status → CALCULATED, review_reason → cleared',
                payableChange: true,
            },
            'RESOLVE_REVIEW': {
                label: 'Resolve Review',
                description: 'Sets comp_status to CALCULATED and clears review_reason. Removes rows from the review queue but does NOT change commission_status or payment state.',
                statusChange: 'comp_status → CALCULATED, review_reason → cleared',
                payableChange: false,
            },
            'MARK_PENDING': {
                label: 'Mark Pending',
                description: 'Sets commission_status to PENDING. Rows remain in the review queue if they have other review reasons.',
                statusChange: 'commission_status → PENDING',
                payableChange: false,
            },
            'RECALCULATE': {
                label: 'Recalculate',
                description: 'Re-runs the compensation engine for each selected row. Requires active comp rules to produce results.',
                statusChange: 'comp_status → recalculated (depends on comp engine result)',
                payableChange: false,
            },
        };
        const config = BULK_ACTIONS[action];
        if (!config) return;
        setBulkModal({ action, ...config });
        setBulkNote('');
    }

    const toggleSelect = (id: string) => {
        const next = new Set(selectedIds);
        if (next.has(id)) next.delete(id); else next.add(id);
        setSelectedIds(next);
    };
    const toggleAll = () => {
        if (selectedIds.size === filteredItems.length) setSelectedIds(new Set());
        else setSelectedIds(new Set(filteredItems.map(i => i.id)));
    };

    const formatAging = (createdAt: string) => {
        const d = new Date(createdAt);
        const days = differenceInDays(new Date(), d);
        if (days > 0) return `${days}d`;
        return `${differenceInHours(new Date(), d)}h`;
    };

    const orgs = Array.from(new Set(items.map(i => i.organization_name)));
    const reasonCodes = Array.from(new Set(items.map(i => {
        const { badges } = formatReviewReason(i.review_reason);
        return badges.map(b => b.code);
    }).flat()));

    const filteredItems = items.filter(i => {
        if (filterOrg && i.organization_name !== filterOrg) return false;
        if (filterReason) {
            const { badges } = formatReviewReason(i.review_reason);
            if (!badges.some(b => b.code === filterReason)) return false;
        }
        return true;
    });

    // Summary stats
    const queueStats = {
        total: items.length,
        chargebacks: items.filter(i => i.review_reason?.includes('CHARGEBACK')).length,
        postDated: items.filter(i => i.review_reason?.includes('POST_DATED')).length,
        missingComm: items.filter(i => i.review_reason?.includes('MISSING_COMMISSION_AMOUNT')).length,
        noCompRule: items.filter(i => i.review_reason?.includes('NO_ACTIVE_ORG_USER_COMP_RULE')).length,
        notesReview: items.filter(i => i.review_reason?.includes('NOTES_REVIEW')).length,
    };

    const d = drawerDetail; // shorthand

    return (
        <div className="w-full relative space-y-6">
            <EntityHeader
                title="Compensation Review Queue"
                subtitle="Global queue for unresolved commission calculations across all organizations."
            />

            {/* Stats Bar */}
            {view === 'QUEUE' && !loading && items.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    <MetricCard label="In Review" value={queueStats.total} />
                    <MetricCard label="Missing Commission" value={queueStats.missingComm} valueColor="amber" />
                    <MetricCard label="Post-Dated" value={queueStats.postDated} valueColor="blue" />
                    <MetricCard label="Chargebacks" value={queueStats.chargebacks} valueColor="red" />
                    <MetricCard label="Notes Review" value={queueStats.notesReview} valueColor="default" />
                    <MetricCard label="No Comp Rule" value={queueStats.noCompRule} valueColor="amber" />
                </div>
            )}

            {/* Tab Bar */}
            <div className="flex items-center space-x-4 mb-4">
                <div className="bg-slate-800 p-1 rounded-lg flex space-x-1">
                    {(['QUEUE', 'HISTORY', 'GAP_REPORT'] as const).map(tab => (
                        <button
                            key={tab}
                            onClick={() => setView(tab)}
                            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${view === tab ? 'bg-slate-700 shadow-sm text-slate-100' : 'text-slate-400 hover:text-slate-200'}`}
                        >
                            {tab === 'GAP_REPORT' ? 'Rule Gap Report' : tab === 'QUEUE' ? 'Active Queue' : 'History Logs'}
                        </button>
                    ))}
                </div>
            </div>

            {error && <div className="p-4 bg-rose-900/30 text-rose-400 rounded-md border border-rose-800/50 text-sm">{error}</div>}

            {/* ─── ACTIVE QUEUE ─── */}
            {view === 'QUEUE' && (
                <>
                    <div className="flex flex-col sm:flex-row gap-4 mb-4">
                        <select value={filterOrg} onChange={e => setFilterOrg(e.target.value)} className="p-2 bg-slate-800 border border-slate-700 rounded-md text-sm text-slate-200">
                            <option value="">All Organizations</option>
                            {orgs.map(o => <option key={o} value={o}>{o}</option>)}
                        </select>
                        <select value={filterReason} onChange={e => setFilterReason(e.target.value)} className="p-2 bg-slate-800 border border-slate-700 rounded-md text-sm text-slate-200">
                            <option value="">All Reasons</option>
                            {reasonCodes.map(code => (
                                <option key={code} value={code}>{REASON_LABELS[code] || code}</option>
                            ))}
                        </select>

                        {selectedIds.size > 0 && (
                            <div className="flex items-center gap-2 ml-auto flex-wrap">
                                <span className="text-sm font-medium text-slate-400">{selectedIds.size} selected</span>
                                <div className="h-4 w-px bg-slate-700" />
                                <button onClick={() => openBulkConfirmation('RECALCULATE')} disabled={actionLoading}
                                    className="px-3 py-1.5 text-sm bg-brand-navy text-white rounded-md hover:bg-brand-navy/90 disabled:opacity-50">
                                    🔄 Bulk Recalculate
                                </button>
                                <button onClick={() => openBulkConfirmation('MARK_CHARGEBACK')} disabled={actionLoading}
                                    className="px-3 py-1.5 text-sm bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50">
                                    🚫 Mark Chargeback / Non-Payable
                                </button>
                                <button onClick={() => openBulkConfirmation('RESOLVE_REVIEW')} disabled={actionLoading}
                                    className="px-3 py-1.5 text-sm border border-emerald-800 bg-emerald-900/30 text-emerald-400 rounded-md hover:bg-emerald-900/50 disabled:opacity-50">
                                    ✓ Resolve Review
                                </button>
                                <button onClick={() => openBulkConfirmation('MARK_PENDING')} disabled={actionLoading}
                                    className="px-3 py-1.5 text-sm border border-slate-700 bg-slate-800 text-slate-300 rounded-md hover:bg-slate-700 disabled:opacity-50">
                                    Mark Pending
                                </button>
                            </div>
                        )}
                    </div>

                    <div className="bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
                        {loading ? (
                            <div className="p-8 text-slate-400 text-center">Loading queue...</div>
                        ) : (
                            <table className="w-full text-sm text-left align-middle border-collapse">
                                <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-medium tracking-wide text-[12px]">
                                    <tr>
                                        <th className="px-4 py-3.5 w-10">
                                            <input type="checkbox" checked={selectedIds.size === filteredItems.length && filteredItems.length > 0} onChange={toggleAll} className="rounded border-slate-600" />
                                        </th>
                                        <th className="px-6 py-3.5 whitespace-nowrap">Organization</th>
                                        <th className="px-6 py-3.5 whitespace-nowrap">Agent / Client</th>
                                        <th className="px-6 py-3.5 whitespace-nowrap text-right">Premium</th>
                                        <th className="px-6 py-3.5 whitespace-nowrap">Commission Status</th>
                                        <th className="px-6 py-3.5 whitespace-nowrap">Review Reason</th>
                                        <th className="px-6 py-3.5 whitespace-nowrap text-right">Aging</th>
                                        <th className="px-6 py-3.5 whitespace-nowrap text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800">
                                    {filteredItems.map(item => {
                                        const { badges } = formatReviewReason(item.review_reason);
                                        return (
                                            <tr key={item.id} className="hover:bg-slate-800/40">
                                                <td className="px-4 py-4">
                                                    <input type="checkbox" checked={selectedIds.has(item.id)} onChange={() => toggleSelect(item.id)} className="rounded border-slate-600" />
                                                </td>
                                                <td className="px-6 py-4 font-medium text-slate-200">{item.organization_name}</td>
                                                <td className="px-6 py-4">
                                                    <div className="font-medium text-slate-200">{item.agent_name}</div>
                                                    <div className="text-[12px] text-slate-400">Client: {item.client_name}</div>
                                                    <div className="text-[11px] text-slate-500">{item.carrier_name} - {item.product_type}</div>
                                                </td>
                                                <td className="px-6 py-4 text-right font-mono font-medium text-emerald-400">
                                                    {fmt(item.annual_premium)}
                                                </td>
                                                <td className="px-6 py-4">
                                                    <StatusBadge status={item.commission_status || 'PENDING'} />
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex flex-wrap gap-1">
                                                        {badges.map((b, i) => (
                                                            <span key={i} title={item.review_reason} className={`inline-flex items-center rounded-md px-2 py-1 text-[11px] font-medium ring-1 ring-inset ${reasonBadgeClass(b.code)}`}>
                                                                {b.label}
                                                            </span>
                                                        ))}
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 text-right text-slate-400 font-medium text-xs">{formatAging(item.created_at)}</td>
                                                <td className="px-6 py-4 text-right">
                                                    <button onClick={() => openDrawer(item)} className="text-[13px] font-medium text-blue-400 hover:underline">
                                                        Resolve
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                    {filteredItems.length === 0 && (
                                        <tr><td colSpan={8} className="px-6 py-8 text-center text-slate-500">Queue is empty.</td></tr>
                                    )}
                                </tbody>
                            </table>
                        )}
                    </div>
                </>
            )}

            {/* ─── HISTORY ─── */}
            {view === 'HISTORY' && (
                <div className="bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
                    {loading ? (
                        <div className="p-8 text-slate-400 text-center">Loading history...</div>
                    ) : (
                        <table className="w-full text-sm text-left align-middle border-collapse">
                            <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-medium tracking-wide text-[12px]">
                                <tr>
                                    <th className="px-6 py-3.5 whitespace-nowrap">Date</th>
                                    <th className="px-6 py-3.5 whitespace-nowrap">Organization</th>
                                    <th className="px-6 py-3.5 whitespace-nowrap">Actor</th>
                                    <th className="px-6 py-3.5 whitespace-nowrap">Action</th>
                                    <th className="px-6 py-3.5 whitespace-nowrap">Status</th>
                                    <th className="px-6 py-3.5">Note</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800">
                                {history.map(item => (
                                    <tr key={item.id} className="hover:bg-slate-800/40">
                                        <td className="px-6 py-4 text-slate-400 text-xs">{new Date(item.created_at).toLocaleString()}</td>
                                        <td className="px-6 py-4 font-medium text-slate-200">{item.organization_name}</td>
                                        <td className="px-6 py-4 text-slate-300">{item.actor_first_name} {item.actor_last_name}</td>
                                        <td className="px-6 py-4">
                                            <span className="font-mono text-[11px] font-bold text-slate-300 bg-slate-800 px-2 py-0.5 rounded">{item.action_type}</span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <StatusBadge status={item.resolution_status} />
                                        </td>
                                        <td className="px-6 py-4 text-slate-400 max-w-xs truncate" title={item.note}>{item.note}</td>
                                    </tr>
                                ))}
                                {history.length === 0 && (
                                    <tr><td colSpan={6} className="px-6 py-8 text-center text-slate-500">No history found.</td></tr>
                                )}
                            </tbody>
                        </table>
                    )}
                </div>
            )}

            {/* ─── GAP REPORT ─── */}
            {view === 'GAP_REPORT' && (
                <div className="bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
                    {loading ? (
                        <div className="p-8 text-slate-400 text-center">Loading gap report...</div>
                    ) : (
                        <>
                            <div className="p-4 bg-amber-900/30 border-b border-amber-800/50">
                                <p className="text-sm text-amber-300 font-medium">
                                    ⚠️ No agents have active compensation rules. All {gapReport.reduce((s: number, r: any) => s + parseInt(r.review_rows), 0)} review rows require either manual commission entry or new comp rules.
                                </p>
                            </div>
                            <table className="w-full text-sm text-left align-middle border-collapse">
                                <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-medium tracking-wide text-[12px]">
                                    <tr>
                                        <th className="px-6 py-3.5 whitespace-nowrap">Agent</th>
                                        <th className="px-6 py-3.5 whitespace-nowrap text-right">Review Rows</th>
                                        <th className="px-6 py-3.5 whitespace-nowrap text-right">AP Affected</th>
                                        <th className="px-6 py-3.5 whitespace-nowrap text-right">Has Sold Comm</th>
                                        <th className="px-6 py-3.5 whitespace-nowrap text-right">Active Rules</th>
                                        <th className="px-6 py-3.5 whitespace-nowrap">Missing Carriers</th>
                                        <th className="px-6 py-3.5 whitespace-nowrap">Missing Products</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800">
                                    {gapReport.map((row: any) => (
                                        <tr key={row.agent_id} className="hover:bg-slate-800/40">
                                            <td className="px-6 py-4 font-medium text-slate-200">{row.agent_name}</td>
                                            <td className="px-6 py-4 text-right font-mono font-medium text-slate-200">{row.review_rows}</td>
                                            <td className="px-6 py-4 text-right font-mono font-medium text-emerald-400">{fmt(row.total_ap)}</td>
                                            <td className="px-6 py-4 text-right">
                                                <span className={parseInt(row.has_sold_commission) > 0 ? 'text-emerald-400 font-medium' : 'text-slate-500'}>{row.has_sold_commission}</span>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <span className={parseInt(row.active_rules) > 0 ? 'text-emerald-400 font-medium' : 'text-rose-400 font-bold'}>{row.active_rules}</span>
                                            </td>
                                            <td className="px-6 py-4 text-xs text-slate-400 max-w-[200px] truncate" title={parseArrayField(row.missing_carriers)}>
                                                {parseArrayField(row.missing_carriers) || '—'}
                                            </td>
                                            <td className="px-6 py-4 text-xs text-slate-400 max-w-[200px] truncate" title={parseArrayField(row.missing_products)}>
                                                {parseArrayField(row.missing_products) || '—'}
                                            </td>
                                        </tr>
                                    ))}
                                    {gapReport.length === 0 && (
                                        <tr><td colSpan={7} className="px-6 py-8 text-center text-slate-500">No gap data found.</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </>
                    )}
                </div>
            )}

            {/* ─── DETAIL DRAWER ─── */}
            {drawerItem && (
                <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/70 backdrop-blur-sm" onClick={e => { if (e.target === e.currentTarget) closeDrawer(); }}>
                    <div className="bg-slate-900 w-full max-w-2xl h-full overflow-y-auto shadow-2xl animate-slide-in border-l border-slate-800">
                        {/* Header */}
                        <div className="sticky top-0 bg-slate-900 border-b border-slate-800 px-6 py-4 flex items-center justify-between z-10">
                            <div>
                                <h3 className="text-lg font-semibold text-slate-100">Resolve Review Item</h3>
                                <p className="text-[13px] text-slate-400 mt-0.5">Review details and take action</p>
                            </div>
                            <button onClick={closeDrawer} className="text-slate-500 hover:text-slate-300 text-xl font-bold">✕</button>
                        </div>

                        <div className="p-6 space-y-6">
                            {drawerLoading ? (
                                <div className="p-8 text-slate-400 text-center">Loading details...</div>
                            ) : (
                                <>
                                    {/* Section 1: Client & Policy */}
                                    <div className="space-y-3">
                                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Client & Policy</h4>
                                        <div className="bg-slate-800 rounded-lg border border-slate-700 p-4 grid grid-cols-2 gap-3 text-sm">
                                            <div><span className="text-slate-400">Client</span><div className="font-medium text-slate-200">{d?.client_name || drawerItem.client_name}</div></div>
                                            <div><span className="text-slate-400">Phone</span><div className="font-medium text-slate-200">{fmtPhone(d?.client_phone, d?.client_phone_normalized)}</div></div>
                                            <div><span className="text-slate-400">Agent</span><div className="font-medium text-slate-200">{d?.agent_name || drawerItem.agent_name}</div></div>
                                            <div><span className="text-slate-400">Organization</span><div className="font-medium text-slate-200">{d?.organization_name || drawerItem.organization_name}</div></div>
                                            <div><span className="text-slate-400">Carrier</span><div className="font-medium text-slate-200">{d?.carrier_name || drawerItem.carrier_name}</div></div>
                                            <div><span className="text-slate-400">Product</span><div className="font-medium text-slate-200">{d?.product_type || drawerItem.product_type}</div></div>
                                            <div><span className="text-slate-400">Annual Premium</span><div className="font-medium font-mono text-emerald-400">{fmt(d?.annual_premium || drawerItem.annual_premium)}</div></div>
                                        </div>
                                    </div>

                                    {/* Section 2: Commission Detail */}
                                    <div className="space-y-3">
                                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Commission Detail</h4>
                                        <div className="bg-slate-800 rounded-lg border border-slate-700 p-4 space-y-3 text-sm">
                                            <div className="flex justify-between items-center">
                                                <span className="text-slate-400">Commission Status</span>
                                                <StatusBadge status={d?.commission_status || drawerItem.commission_status || 'PENDING'} />
                                            </div>
                                            <div className="flex justify-between items-center">
                                                <span className="text-slate-400">Comp Status</span>
                                                <StatusBadge status={d?.comp_status || 'NEEDS_REVIEW'} />
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-slate-400">Review Reason</span>
                                                <div className="flex flex-wrap gap-1 justify-end max-w-[60%]">
                                                    {formatReviewReason(d?.review_reason || drawerItem.review_reason).badges.map((b, i) => (
                                                        <span key={i} className={`inline-flex items-center rounded-md px-2 py-1 text-[11px] font-medium ring-1 ring-inset ${reasonBadgeClass(b.code)}`}>
                                                            {b.label}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                            <div className="flex justify-between"><span className="text-slate-400">Raw Reason</span>
                                                <span className="text-[11px] font-mono text-slate-500 max-w-[60%] text-right break-all">{d?.review_reason || drawerItem.review_reason}</span>
                                            </div>
                                            <div className="border-t border-slate-700 pt-3 grid grid-cols-3 gap-3">
                                                <div><span className="text-slate-500 text-xs">Agent Commission</span><div className="font-mono font-medium text-emerald-400">{fmt(d?.agent_commission_amount)}</div></div>
                                                <div><span className="text-slate-500 text-xs">Paid Commission</span><div className="font-mono font-medium text-emerald-400">{fmt(d?.paid_commission)}</div></div>
                                                <div><span className="text-slate-500 text-xs">Estimated Commission</span><div className="font-mono font-medium text-emerald-400">{fmt(d?.estimated_commission)}</div></div>
                                            </div>
                                            <div className="flex justify-between"><span className="text-slate-400">Commission Source</span><span className="font-medium text-slate-200">{d?.commission_source || '—'}</span></div>
                                        </div>
                                    </div>

                                    {/* Section 3: Sold Sheet Context */}
                                    <div className="space-y-3">
                                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Sold Sheet Context</h4>
                                        <div className="bg-slate-800 rounded-lg border border-slate-700 p-4 grid grid-cols-2 gap-3 text-sm">
                                            <div><span className="text-slate-400">PAID TODAY</span><div className="font-medium text-slate-200">{d?.sold_sheet_paid_today || '—'}</div></div>
                                            <div><span className="text-slate-400">Post Date</span><div className="font-medium text-slate-200">{d?.sold_sheet_post_date || '—'}</div></div>
                                            <div><span className="text-slate-400">Agency Pay Date</span><div className="font-medium text-slate-200">{d?.sold_sheet_agency_pay_date || '—'}</div></div>
                                            <div><span className="text-slate-400">Sold Sheet Commission</span><div className="font-medium font-mono text-emerald-400">{d?.sold_sheet_commission || '—'}</div></div>
                                            <div className="col-span-2"><span className="text-slate-400">Notes</span><div className="font-medium text-sm mt-1 text-slate-300">{d?.sold_sheet_notes || '—'}</div></div>
                                        </div>
                                    </div>

                                    {/* Section 4: Comp Rule Status */}
                                    <div className="space-y-3">
                                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Comp Rule Status</h4>
                                        <div className={`rounded-lg border p-4 text-sm ${d?.has_active_comp_rule ? 'bg-emerald-900/20 border-emerald-800/50' : 'bg-rose-900/20 border-rose-800/50'}`}>
                                            <div className="flex items-center gap-2">
                                                <span className={`text-lg ${d?.has_active_comp_rule ? '🟢' : '🔴'}`}>{d?.has_active_comp_rule ? '✓' : '✗'}</span>
                                                <span className="font-medium text-slate-200">
                                                    {d?.has_active_comp_rule ? 'Active comp rule exists for this agent' : 'No active comp rule found for this agent'}
                                                </span>
                                            </div>
                                            {!d?.has_active_comp_rule && (
                                                <p className="mt-2 text-sm text-rose-400">
                                                    Missing: {d?.carrier_name || drawerItem.carrier_name} / {d?.product_type || drawerItem.product_type} rule for agent.
                                                    Recalculate will fail until a comp rule is created.
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    {/* ─── RESOLVE ACTIONS ─── */}
                                    <div className="space-y-4 border-t border-slate-800 pt-6">
                                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Resolve Actions</h4>

                                        {/* Action Buttons */}
                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                            {[
                                                { action: 'SET_COMMISSION', label: 'Enter Commission', icon: '💰' },
                                                { action: 'MARK_PAID', label: 'Mark Paid', icon: '✅' },
                                                { action: 'MARK_PENDING', label: 'Mark Pending', icon: '⏳' },
                                                { action: 'MARK_POST_DATED', label: 'Mark Post-Dated', icon: '📅' },
                                                { action: 'MARK_CHARGEBACK', label: 'Mark Chargeback', icon: '🚫' },
                                                { action: 'ADD_NOTE', label: 'Add Note', icon: '📝' },
                                                { action: 'RESOLVE_REVIEW', label: 'Resolve Review', icon: '✓' },
                                                { action: 'RECALCULATE', label: 'Recalculate', icon: '🔄' },
                                            ].map(a => (
                                                <button
                                                    key={a.action}
                                                    onClick={() => setActiveAction(activeAction === a.action ? null : a.action)}
                                                    className={`p-3 rounded-lg border text-sm font-medium text-left transition-colors ${activeAction === a.action ? 'border-blue-500 bg-blue-900/20 text-blue-400 ring-2 ring-blue-500/20' : 'border-slate-700 hover:bg-slate-800/60 text-slate-300'}`}
                                                >
                                                    <span className="mr-1">{a.icon}</span> {a.label}
                                                </button>
                                            ))}
                                        </div>

                                        {/* Active Action Panel */}
                                        {activeAction && (
                                            <div className="bg-slate-800 rounded-lg border border-slate-700 p-4 space-y-3">
                                                <h5 className="font-semibold text-sm text-slate-200">
                                                    {activeAction === 'SET_COMMISSION' ? 'Enter Commission Amount' :
                                                     activeAction === 'RECALCULATE' ? 'Recalculate Compensation' :
                                                     activeAction.replace('MARK_', 'Mark ').replace('_', ' ')}
                                                </h5>

                                                {activeAction === 'SET_COMMISSION' && (
                                                    <div>
                                                        <label className="block text-[13px] text-slate-400 mb-1">Commission Amount ($)</label>
                                                        <input
                                                            type="number" step="0.01" min="0"
                                                            value={commissionAmountInput}
                                                            onChange={e => setCommissionAmountInput(e.target.value)}
                                                            placeholder="0.00"
                                                            className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-sm font-mono text-slate-200 placeholder-slate-500 focus:ring-2 focus:ring-blue-500/30 outline-none"
                                                        />
                                                        <p className="text-[11px] text-slate-500 mt-1">Sets agent_commission_amount and commission_source = MANUAL_FINANCE_OVERRIDE. Does NOT mark as paid.</p>
                                                    </div>
                                                )}

                                                <div>
                                                    <label className="block text-[13px] font-medium text-slate-300 mb-1">Resolution Note *</label>
                                                    <textarea
                                                        value={actionNote}
                                                        onChange={e => setActionNote(e.target.value)}
                                                        placeholder="Explain the action taken..."
                                                        className="w-full bg-slate-900 border border-slate-700 rounded-lg p-3 text-sm text-slate-200 placeholder-slate-500 focus:ring-2 focus:ring-blue-500/30 outline-none"
                                                        rows={2}
                                                        required
                                                    />
                                                </div>

                                                <div className="flex justify-end gap-2">
                                                    <button onClick={() => setActiveAction(null)} className="px-4 py-2 text-[13px] font-medium text-slate-400 hover:text-slate-200">Cancel</button>
                                                    <button
                                                        onClick={() => {
                                                            if (activeAction === 'RECALCULATE') {
                                                                // Use legacy recalculate endpoint
                                                                setSelectedItem(drawerItem);
                                                                setNote(actionNote);
                                                                closeDrawer();
                                                                handleRecalculate();
                                                            } else {
                                                                executeAction(activeAction, activeAction === 'SET_COMMISSION' ? { commission_amount: parseFloat(commissionAmountInput) } : undefined);
                                                            }
                                                        }}
                                                        disabled={!actionNote.trim() || actionLoading || (activeAction === 'SET_COMMISSION' && (!commissionAmountInput || parseFloat(commissionAmountInput) < 0))}
                                                        className="px-4 py-2 text-[13px] font-medium rounded-md bg-brand-navy text-white hover:bg-brand-navy/90 disabled:opacity-50"
                                                    >
                                                        {actionLoading ? 'Processing...' : 'Confirm'}
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}
            {/* ─── BULK CONFIRMATION MODAL ─── */}
            {bulkModal && (() => {
                const affected = filteredItems.filter(i => selectedIds.has(i.id));
                const totalAP = affected.reduce((s, i) => s + parseFloat(i.annual_premium || '0'), 0);
                const totalComm = affected.reduce((s, i) => s + parseFloat(i.agent_commission_amount || '0'), 0);
                const statusCounts: Record<string, number> = {};
                affected.forEach(i => {
                    const cs = i.commission_status || 'UNKNOWN';
                    statusCounts[cs] = (statusCounts[cs] || 0) + 1;
                });
                const reasonCounts: Record<string, number> = {};
                affected.forEach(i => {
                    const { badges } = formatReviewReason(i.review_reason);
                    badges.forEach(b => { reasonCounts[b.label] = (reasonCounts[b.label] || 0) + 1; });
                });

                return (
                    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm" onClick={e => { if (e.target === e.currentTarget) { setBulkModal(null); setBulkNote(''); } }}>
                        <div className="bg-slate-900 rounded-2xl shadow-2xl max-w-lg w-full mx-4 overflow-hidden border border-slate-800">
                            {/* Header */}
                            <div className={`px-6 py-4 border-b ${
                                bulkModal.action === 'MARK_CHARGEBACK' ? 'bg-rose-900/20 border-rose-800/50' :
                                bulkModal.action === 'RESOLVE_REVIEW' ? 'bg-emerald-900/20 border-emerald-800/50' :
                                'bg-slate-800 border-slate-700'
                            }`}>
                                <h3 className="text-lg font-semibold text-slate-100">Confirm Bulk Action</h3>
                                <p className={`text-sm mt-0.5 ${
                                    bulkModal.action === 'MARK_CHARGEBACK' ? 'text-rose-400' :
                                    bulkModal.action === 'RESOLVE_REVIEW' ? 'text-emerald-400' :
                                    'text-slate-400'
                                }`}>{bulkModal.label}</p>
                            </div>

                            <div className="px-6 py-5 space-y-4">
                                {/* Impact Summary */}
                                <div className="bg-slate-800 rounded-lg border border-slate-700 divide-y divide-slate-700">
                                    <div className="grid grid-cols-2 gap-x-6 gap-y-3 px-4 py-3">
                                        <div>
                                            <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Rows Affected</p>
                                            <p className="text-lg font-bold text-slate-100">{affected.length}</p>
                                        </div>
                                        <div>
                                            <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Total AP Affected</p>
                                            <p className="text-lg font-bold font-mono text-emerald-400">{fmt(totalAP)}</p>
                                        </div>
                                        <div>
                                            <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Commission Amount</p>
                                            <p className="text-lg font-bold font-mono text-emerald-400">{totalComm > 0 ? fmt(totalComm) : '$0.00 (none set)'}</p>
                                        </div>
                                        <div>
                                            <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Audit Events</p>
                                            <p className="text-lg font-bold text-emerald-400">✓ Written per row</p>
                                        </div>
                                    </div>

                                    {/* Current statuses */}
                                    <div className="px-4 py-3">
                                        <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wider mb-1.5">Current Commission Statuses</p>
                                        <div className="flex flex-wrap gap-1.5">
                                            {Object.entries(statusCounts).map(([st, cnt]) => (
                                                <span key={st} className="inline-flex items-center gap-1">
                                                    <StatusBadge status={st} size="sm" />
                                                    <span className="text-[10px] text-slate-500">×{cnt}</span>
                                                </span>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Review reasons */}
                                    <div className="px-4 py-3">
                                        <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wider mb-1.5">Review Reasons</p>
                                        <div className="flex flex-wrap gap-1.5">
                                            {Object.entries(reasonCounts).sort((a,b) => b[1]-a[1]).slice(0,8).map(([reason, cnt]) => (
                                                <span key={reason} className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-slate-700 text-slate-300">
                                                    {reason} <span className="text-[10px] opacity-70">×{cnt}</span>
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                {/* Status change */}
                                <div className="bg-amber-900/20 border border-amber-800/50 rounded-lg px-4 py-3">
                                    <p className="text-xs font-semibold text-amber-300 mb-1">Status Change</p>
                                    <p className="text-sm text-amber-400 font-mono">{bulkModal.statusChange}</p>
                                    {bulkModal.payableChange && (
                                        <p className="text-xs text-rose-400 font-semibold mt-1">⚠ Payable totals WILL change — these rows will be excluded from commission payouts.</p>
                                    )}
                                    {!bulkModal.payableChange && (
                                        <p className="text-xs text-emerald-400 mt-1">✓ Payable totals will NOT change.</p>
                                    )}
                                </div>

                                {/* Description */}
                                <p className="text-sm text-slate-400">{bulkModal.description}</p>

                                {/* Note input */}
                                <div>
                                    <label className="block text-xs font-semibold text-slate-400 mb-1">Finance Note (required)</label>
                                    <textarea
                                        value={bulkNote}
                                        onChange={e => setBulkNote(e.target.value)}
                                        rows={2}
                                        placeholder="Reason for this bulk action..."
                                        className="w-full px-3 py-2 text-sm bg-slate-800 border border-slate-700 rounded-lg text-slate-200 placeholder-slate-500 focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                                    />
                                </div>
                            </div>

                            {/* Footer */}
                            <div className="px-6 py-4 bg-slate-800 border-t border-slate-700 flex items-center justify-between">
                                <button onClick={() => { setBulkModal(null); setBulkNote(''); }} className="px-4 py-2 text-sm text-slate-400 hover:text-slate-200">
                                    Cancel
                                </button>
                                <button
                                    onClick={() => handleBulkAction(bulkModal.action)}
                                    disabled={!bulkNote.trim() || actionLoading}
                                    className={`px-5 py-2 text-sm font-medium rounded-md disabled:opacity-50 ${
                                        bulkModal.action === 'MARK_CHARGEBACK'
                                            ? 'bg-red-600 text-white hover:bg-red-700'
                                            : 'bg-brand-navy text-white hover:bg-brand-navy/90'
                                    }`}
                                >
                                    {actionLoading ? 'Processing...' : `Confirm: ${bulkModal.label} (${affected.length} rows)`}
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })()}
        </div>
    );
}
